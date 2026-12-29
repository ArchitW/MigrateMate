import path from "node:path";
import { glob, readFile } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import { isProductionSourceFile, SOURCE_SCAN_IGNORE } from "./scanIgnore.js";

export type BlockerCategory =
  | "direct-db-coupling"
  | "global-superglobal-state"
  | "external-io-side-effect"
  | "hardcoded-instantiation";

export interface SeamRecommendation {
  file: string;
  line: number;
  blocker: BlockerCategory;
  technique: string;
  seamType: "object-seam" | "extract-wrapper" | "parameter-seam";
  suggestion: string;
}

export interface SeamAnalysisResult {
  repoPath: string;
  filesAnalyzed: number;
  blockerCount: number;
  seams: SeamRecommendation[];
  characterizationStubs: Array<{ targetFile: string; suggestedTestFile: string; template: string }>;
}

interface BlockerRule {
  blocker: BlockerCategory;
  pattern: RegExp;
  technique: string;
  seamType: SeamRecommendation["seamType"];
  suggestion: string;
}

const BLOCKER_RULES: BlockerRule[] = [
  {
    blocker: "direct-db-coupling",
    pattern: /(?:\$DBH->|mysqli_|mysql_query\s*\(|new\s+PDO\s*\(|createConnection\s*\(|\.query\s*\(|knex\s*\(|prisma\.)/i,
    technique: "Extract and Override Call / Repository Adapter Seam",
    seamType: "object-seam",
    suggestion:
      "Wrap direct database queries inside an injectable query function or repository class so tests supply an in-memory double."
  },
  {
    blocker: "global-superglobal-state",
    pattern: /(?:\$_(?:SESSION|GET|POST|REQUEST|COOKIE|SERVER)\b|\bglobal\s+\$|process\.env\b)/,
    technique: "Replace Global Reference with Getter / Parameterize Method",
    seamType: "parameter-seam",
    suggestion:
      "Pass request, session, and config values as explicit function arguments instead of reading superglobals inside business logic."
  },
  {
    blocker: "external-io-side-effect",
    pattern: /(?:\bmail\s*\(|\bcurl_exec\s*\(|\bfile_put_contents\s*\(|\bfetch\s*\(|axios\.(?:get|post|put|delete)\s*\(|fs\.writeFile)/,
    technique: "Extract Interface / Sprout Method / Wrap Method",
    seamType: "extract-wrapper",
    suggestion:
      "Isolate network, mail, and filesystem side effects behind a thin adapter or sprout tested pure functions for new behavior."
  },
  {
    blocker: "hardcoded-instantiation",
    pattern: /\bnew\s+(?:PHPMailer|Stripe|StripeClient|S3Client|Client)\b/,
    technique: "Extract and Override Factory Method / Parameterize Constructor",
    seamType: "object-seam",
    suggestion:
      "Move concrete third-party client instantiation into a factory helper or pass the collaborator from callers."
  }
];

function buildCharacterizationStub(relPath: string): { targetFile: string; suggestedTestFile: string; template: string } {
  const ext = path.extname(relPath).toLowerCase();
  const baseName = path.basename(relPath, ext).replace(/[^A-Za-z0-9_]/g, "");

  if (ext === ".php") {
    const className = `${baseName.charAt(0).toUpperCase()}${baseName.slice(1)}CharacterizationTest`;
    return {
      targetFile: relPath,
      suggestedTestFile: `tests/${className}.php`,
      template: [
        "<?php",
        "declare(strict_types=1);",
        "",
        "use PHPUnit\\Framework\\TestCase;",
        "",
        `final class ${className} extends TestCase`,
        "{",
        `    public function testCapturesCurrentBehaviorFor${baseName}(): void`,
        "    {",
        `        // 1. Inject stubbed session/input array and fake PDO/mailer collaborators instead of globals.`,
        `        // 2. Invoke extracted pure helper or wrapped entrypoint for ${relPath}.`,
        "        // 3. Assert current observable output or state before refactoring internals.",
        "        $this->markTestIncomplete('Wire extracted seam helper and lock current baseline output.');",
        "    }",
        "}",
        ""
      ].join("\n")
    };
  }

  if (ext === ".py") {
    return {
      targetFile: relPath,
      suggestedTestFile: `tests/test_${baseName.toLowerCase()}_characterization.py`,
      template: [
        `def test_${baseName.toLowerCase()}_baseline(monkeypatch):`,
        `    # Replace DB/HTTP seams via monkeypatch or dependency injection for ${relPath}`,
        "    raise NotImplementedError('Wire characterization assertions for current behavior')",
        ""
      ].join("\n")
    };
  }

  return {
    targetFile: relPath,
    suggestedTestFile: `tests/${baseName}.characterization.test.${ext === ".ts" || ext === ".tsx" ? "ts" : "js"}`,
    template: [
      `import { describe, it, expect } from "vitest";`,
      "",
      `describe("${relPath} characterization baseline", () => {`,
      `  it("preserves current observable behavior before refactoring", async () => {`,
      `    // 1. Pass fake collaborators through extracted parameter/factory seams.`,
      `    // 2. Assert current output and error paths for ${relPath}.`,
      `    expect(true).toBe(true);`,
      "  });",
      "});",
      ""
    ].join("\n")
  };
}

/**
 * Analyzes source files for dependency-breaking blockers (DB coupling, globals,
 * I/O side effects, hardcoded instantiations) and returns concrete Feathers seam
 * techniques plus characterization test skeletons.
 */
export async function analyzeSeams(
  repoPathInput: string,
  options: { targetFiles?: string[]; maxFiles?: number } = {}
): Promise<SeamAnalysisResult> {
  const repoPath = await resolveRepoPath(repoPathInput);
  const maxFiles = options.maxFiles ?? 10;

  let candidateFiles: string[];
  if (options.targetFiles && options.targetFiles.length > 0) {
    candidateFiles = options.targetFiles
      .map((item) => item.split(path.sep).join("/").replace(/^\.\//, ""))
      .filter((relPath) => isProductionSourceFile(relPath));
  } else {
    const discovered = await glob("**/*", { cwd: repoPath, maxDepth: 6, ignore: SOURCE_SCAN_IGNORE });
    candidateFiles = discovered
      .map((file) => path.relative(repoPath, file).split(path.sep).join("/"))
      .filter((relPath) => isProductionSourceFile(relPath));
  }

  const fileMatches: Array<{ file: string; recommendations: SeamRecommendation[] }> = [];

  for (const relPath of candidateFiles) {
    let raw: string;
    try {
      raw = await readFile(path.join(repoPath, relPath));
    } catch {
      continue;
    }
    const recommendations: SeamRecommendation[] = [];
    const lines = raw.split(/\r?\n/);

    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx] ?? "";
      const trimmed = line.trim();
      if (line.length > 1000 || trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("*")) {
        continue;
      }
      for (const rule of BLOCKER_RULES) {
        if (rule.pattern.test(line)) {
          recommendations.push({
            file: relPath,
            line: idx + 1,
            blocker: rule.blocker,
            technique: rule.technique,
            seamType: rule.seamType,
            suggestion: rule.suggestion
          });
          break;
        }
      }
      if (recommendations.length >= 12) {
        break;
      }
    }

    if (recommendations.length > 0) {
      fileMatches.push({ file: relPath, recommendations });
    }
  }

  fileMatches.sort((a, b) => b.recommendations.length - a.recommendations.length || a.file.localeCompare(b.file));
  const selected = fileMatches.slice(0, maxFiles);
  const seams = selected.flatMap((entry) => entry.recommendations);
  const characterizationStubs = selected.slice(0, 5).map((entry) => buildCharacterizationStub(entry.file));

  return {
    repoPath,
    filesAnalyzed: candidateFiles.length,
    blockerCount: seams.length,
    seams,
    characterizationStubs
  };
}
