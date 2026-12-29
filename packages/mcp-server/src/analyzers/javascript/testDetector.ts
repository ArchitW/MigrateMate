import path from "node:path";
import { glob } from "../../utils/fs.js";
import type { PackageJsonData } from "./packageJsonAnalyzer.js";
import type { TestAnalysis, TestConfidence } from "./types.js";

export const TEST_FRAMEWORK_DEPENDENCIES = [
  "jest",
  "vitest",
  "mocha",
  "jasmine",
  "ava",
  "cypress",
  "playwright"
] as const;

const COVERAGE_DEPENDENCIES = ["nyc", "jest", "c8"] as const;

const SCAN_IGNORE_PATTERNS = [
  "**/node_modules/**",
  "**/.git/**",
  "**/vendor/**",
  "**/vendor_old/**",
  "**/vendor-old/**",
  "**/old_vendor/**",
  "**/*_old/**",
  "**/*.bak/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/.next/**",
  "**/.nuxt/**",
  "**/out/**",
  "**/.cache/**",
  "**/tmp/**",
  "**/temp/**"
];

const TEST_FILE_PATTERNS = [
  "**/*.test.js",
  "**/*.test.ts",
  "**/*.spec.js",
  "**/*.spec.ts",
  "**/__tests__/**",
  "test/**",
  "tests/**"
];

export interface TestDetectorOptions {
  maxDepth?: number;
}

function calculateConfidence(hasFramework: boolean, hasScript: boolean, hasFiles: boolean): TestConfidence {
  if (!hasFramework && !hasScript && !hasFiles) {
    return "none";
  }
  if (hasFramework && hasScript && hasFiles) {
    return "high";
  }
  if (hasFiles || (hasFramework && hasScript)) {
    return "medium";
  }
  return "low";
}

/**
 * Detects test frameworks, scripts, files, coverage tools, and a confidence
 * level. File scanning is limited by options.maxDepth.
 */
export async function detectTests(
  repoPath: string,
  packageJson: PackageJsonData,
  options: TestDetectorOptions = {}
): Promise<TestAnalysis> {
  const allDependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
  const frameworks = TEST_FRAMEWORK_DEPENDENCIES.filter((name) => name in allDependencies);
  const hasFramework = frameworks.length > 0;

  const testScripts: string[] = [];
  let scriptCommandHasCoverage = false;
  for (const [scriptName, command] of Object.entries(packageJson.scripts)) {
    const lowerCommand = command.toLowerCase();
    const commandHasFramework = TEST_FRAMEWORK_DEPENDENCIES.some((name) => lowerCommand.includes(name));
    if (scriptName.toLowerCase().includes("test") || commandHasFramework) {
      testScripts.push(scriptName);
    }
    if (lowerCommand.includes("coverage")) {
      scriptCommandHasCoverage = true;
    }
  }
  const hasScript = testScripts.length > 0;

  const maxDepth = options.maxDepth ?? 4;
  const fileSet = new Set<string>();
  for (const pattern of TEST_FILE_PATTERNS) {
    const matches = await glob(pattern, { cwd: repoPath, maxDepth, ignore: SCAN_IGNORE_PATTERNS });
    for (const match of matches) {
      fileSet.add(path.resolve(match));
    }
  }
  const hasFiles = fileSet.size > 0;

  const coverageDetected =
    scriptCommandHasCoverage || COVERAGE_DEPENDENCIES.some((name) => name in allDependencies);

  const confidence = calculateConfidence(hasFramework, hasScript, hasFiles);

  return {
    detected: hasFramework || hasScript || hasFiles,
    frameworks,
    testScripts,
    testFiles: fileSet.size,
    coverageDetected,
    confidence
  };
}
