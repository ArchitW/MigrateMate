import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { GitRunner } from "../../src/analyzers/gitBehavioralAnalyzer.js";
import { handleAnalyzeHotspots } from "../../src/tools/analyzeHotspots.js";
import { handleGenerateReport } from "../../src/tools/generateReport.js";
import { handleMapDependencies } from "../../src/tools/mapDependencies.js";
import { handleSuggestSeams } from "../../src/tools/suggestSeams.js";
import { handleUpdateTicket } from "../../src/tools/updateTicket.js";
import { handleVerifyCheckpoint } from "../../src/tools/verifyCheckpoint.js";
import {
  analyzeHotspotsInputSchema,
  generateReportInputSchema,
  mapDependenciesInputSchema,
  suggestSeamsInputSchema,
  updateTicketInputSchema,
  verifyCheckpointInputSchema
} from "../../src/tools/schemas.js";

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

async function createRepo(prefix: string, files: Record<string, string>): Promise<string> {
  const repoPath = await mkdtemp(path.join(tempRoot, `${prefix}-`));
  for (const [relPath, content] of Object.entries(files)) {
    const abs = path.join(repoPath, ...relPath.split("/"));
    await mkdir(path.dirname(abs), { recursive: true });
    await writeFile(abs, content);
  }
  return repoPath;
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-modern-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("modernization roadmap MCP tools (Phases 1-4)", () => {
  it("Phase 1: analyzes Git churn hotspots, temporal coupling, ownership risks, and degrades cleanly outside git", async () => {
    const repoPath = await createRepo("vcs-repo", {
      "src/billing.ts": Array.from({ length: 80 }, (_, idx) => `if (x === ${idx}) { return ${idx}; }`).join("\n"),
      "config/rates.ts": "export const RATE = 1;\n",
      "src/orphan.ts": "export const x = 1;\n"
    });

    const noGit = await handleAnalyzeHotspots(analyzeHotspotsInputSchema.parse({ repoPath }));
    expect(noGit.available).toBe(false);
    expect(noGit.warning).toContain("No .git repository found");

    const fakeLog = [
      "@@@c1|Alice|a@x.com|2026-12-01T00:00:00Z",
      "15\t3\tsrc/billing.ts",
      "5\t1\tconfig/rates.ts",
      "@@@c2|Alice|a@x.com|2026-12-02T00:00:00Z",
      "10\t2\tsrc/billing.ts",
      "4\t0\tconfig/rates.ts",
      "@@@c3|Bob|b@x.com|2026-12-03T00:00:00Z",
      "8\t4\tsrc/billing.ts",
      "2\t1\tconfig/rates.ts",
      "@@@c4|Carol|c@x.com|2026-12-04T00:00:00Z",
      "12\t5\tsrc/billing.ts",
      "@@@c5|Dave|d@x.com|2026-12-05T00:00:00Z",
      "6\t1\tsrc/billing.ts"
    ].join("\n");

    const fakeGit: GitRunner = vi.fn(async () => ({ stdout: fakeLog, stderr: "" }));
    const vcs = await handleAnalyzeHotspots(analyzeHotspotsInputSchema.parse({ repoPath }), { git: fakeGit });

    expect(vcs.available).toBe(true);
    expect(vcs.commitsAnalyzed).toBe(5);
    expect(vcs.hotspots[0]).toMatchObject({ file: "src/billing.ts", commits: 5, authors: 4 });
    expect(vcs.coupledPairs[0]).toMatchObject({
      fileA: "config/rates.ts",
      fileB: "src/billing.ts",
      sharedCommits: 3,
      crossDirectory: true
    });
    expect(vcs.ownershipRisks.some((item) => item.file === "src/billing.ts" && item.kind === "ownership-diffusion")).toBe(
      true
    );
  });

  it("Phase 2: maps PHP/JS internal dependencies, shared hubs, orphan backups, cycles, and Mermaid system map", async () => {
    const repoPath = await createRepo("php-graph", {
      "composer.json": JSON.stringify({ require: { php: ">=5.2" } }),
      "index.php": "<?php include './config/databases.php'; include 'config/common.php'; ?>\n",
      "details.php": "<?php require_once 'config/databases.php'; ?>\n",
      "config/databases.php": "<?php $DBH = null; ?>\n",
      "config/common.php": "<?php require_once './helper_a.php'; ?>\n",
      "config/helper_a.php": "<?php require_once './helper_b.php'; ?>\n",
      "config/helper_b.php": "<?php require_once './helper_a.php'; ?>\n",
      "1.php": "<?php echo 'scratch'; ?>\n",
      "details_.php": "<?php echo 'backup'; ?>\n"
    });

    const graph = await handleMapDependencies(mapDependenciesInputSchema.parse({ repoPath }));
    expect(graph.sharedHubs[0]).toMatchObject({ file: "config/databases.php", dependents: 2 });
    expect(graph.entrypoints).toContain("index.php");
    expect(graph.orphanCandidates).toEqual(expect.arrayContaining(["1.php", "details_.php"]));
    expect(graph.cycles.length).toBeGreaterThan(0);
    expect(graph.markdown).toContain("# System Comprehension Map");
    expect(graph.markdown).toContain("```mermaid");
  });

  it("Phase 3: identifies Feathers testability blockers and emits language-specific characterization stubs", async () => {
    const repoPath = await createRepo("seam-php", {
      "composer.json": JSON.stringify({ require: { php: ">=5.2" } }),
      "adduser.php": [
        "<?php",
        "$user = $_POST['name'];",
        "$rs = $DBH->query('SELECT * FROM users');",
        "$mailer = new PHPMailer();",
        "mail($user, 'hi', 'body');"
      ].join("\n")
    });

    const result = await handleSuggestSeams(suggestSeamsInputSchema.parse({ repoPath }));
    expect(result.blockerCount).toBe(4);
    expect(result.seams.map((s) => s.blocker)).toEqual(
      expect.arrayContaining([
        "global-superglobal-state",
        "direct-db-coupling",
        "hardcoded-instantiation",
        "external-io-side-effect"
      ])
    );
    expect(result.characterizationStubs[0]?.suggestedTestFile).toBe("tests/AdduserCharacterizationTest.php");
    expect(result.characterizationStubs[0]?.template).toContain("PHPUnit\\Framework\\TestCase");
  });

  it("Phase 4: generates system-map, shim-cleanup steps, exitCriteria, and verifies checkpoints + Two-Hats scope", async () => {
    const repoPath = await createRepo("phase4-php", {
      "composer.json": JSON.stringify({ require: { php: ">=5.2", "stripe/stripe-php": "^15.7" } }),
      "auth.php": "<?php if (!isset($_SESSION['id'])) { header(\"Location:login.php\"); }\n",
      "config/db.php": "<?php $DBH = null;\n"
    });

    const report = await handleGenerateReport(generateReportInputSchema.parse({ repoPath }));
    expect(report.files.some((file) => file.type === "system-map")).toBe(true);
    const planMd = await readFile(path.join(repoPath, ".migratemate", "migration-plan.md"), "utf8");
    expect(planMd).toContain("#### Exit Criteria");
    expect(planMd).toContain("Post-migration shim and artifact cleanup");

    const failedCheck = await handleVerifyCheckpoint(verifyCheckpointInputSchema.parse({ repoPath, ticketId: "T-001" }), {
      git: async () => ({ stdout: " M auth.php\n", stderr: "" })
    });
    expect(failedCheck.passed).toBe(false);
    expect(failedCheck.failures[0]).toContain("testing.testFiles > 0");

    // Add a unit test file, fix the unguarded redirect, then verify checkpoint passes with improvement delta!
    await mkdir(path.join(repoPath, "tests"), { recursive: true });
    await writeFile(path.join(repoPath, "tests", "AuthTest.php"), "<?php class AuthTest {}\n");
    await writeFile(path.join(repoPath, "auth.php"), "<?php if (!isset($_SESSION['id'])) { header(\"Location:login.php\"); exit; }\n");

    const passingCheck = await handleVerifyCheckpoint(verifyCheckpointInputSchema.parse({ repoPath, ticketId: "T-001" }), {
      git: async () => ({ stdout: " M auth.php\n?? tests/AuthTest.php\n", stderr: "" })
    });
    expect(passingCheck.passed).toBe(true);
    expect(passingCheck.regressions).toEqual([]);
    expect(passingCheck.metricDeltas.find((item) => item.metric === "unguardedRedirects")).toMatchObject({
      baseline: 1,
      current: 0,
      direction: "improved"
    });

    await handleUpdateTicket(updateTicketInputSchema.parse({ repoPath, ticketId: "T-001", status: "done" }));

    // Introduce an XSS regression and verify checkpoint catches it!
    await writeFile(path.join(repoPath, "auth.php"), "<?php echo $_GET['bad'];\n");
    const regressedCheck = await handleVerifyCheckpoint(verifyCheckpointInputSchema.parse({ repoPath, ticketId: "T-002" }), {
      git: async () => ({ stdout: " M auth.php\n", stderr: "" })
    });
    expect(regressedCheck.passed).toBe(false);
    expect(regressedCheck.regressions.some((item) => item.metric === "xssSinks")).toBe(true);
  });
});
