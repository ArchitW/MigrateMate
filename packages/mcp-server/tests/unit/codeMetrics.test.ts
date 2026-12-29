import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyzeRepository } from "../../src/analyzers/analyzeRepository.js";
import { scanCodeMetrics } from "../../src/analyzers/codeMetrics.js";
import { computeMetricDeltas } from "../../src/reports/workspaceDocs.js";

let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-metrics-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("codeMetrics scanner and delta engine", () => {
  it("measures SQL concatenation, unguarded redirects, redacted secrets, XSS sinks, deprecated APIs, and clutter", async () => {
    const repoPath = await mkdtemp(path.join(tempRoot, "legacy-php-"));
    await writeFile(path.join(repoPath, "composer.json"), JSON.stringify({ require: { php: ">=5.2" } }));
    await writeFile(
      path.join(repoPath, "auth.php"),
      [
        "<?php",
        "if (!isset($_SESSION['email'])) { header(\"Location:session_exp.php\"); }",
        "$q = 'SELECT id FROM logins WHERE name = \"' . $_POST['user'] . '\"';",
        "$smtp_pass = \"super-secret-value-12345\";",
        "echo $_GET['msg'];",
        "$x = @$missing;",
        "if (get_magic_quotes_gpc()) {}"
      ].join("\n")
    );
    await writeFile(path.join(repoPath, "error_log"), "stack");
    await mkdir(path.join(repoPath, "PHPMailer"), { recursive: true });
    await writeFile(path.join(repoPath, "PHPMailer", "ignored.php"), "<?php echo $_GET['x'];\n");
    await writeFile(path.join(repoPath, "jquery-11.0.min.js"), "a.innerHTML = b;\n");

    const metrics = await scanCodeMetrics(repoPath);
    expect(metrics.scannedFiles).toBe(1);
    expect(metrics.unguardedRedirects.count).toBe(1);
    expect(metrics.sqlConcatenation.count).toBe(1);
    expect(metrics.hardcodedSecrets.count).toBe(1);
    expect(metrics.hardcodedSecrets.samples[0]?.detail).not.toContain("super-secret-value-12345");
    expect(metrics.xssSinks.count).toBe(1);
    expect(metrics.deprecatedRuntimeApis.count).toBe(1);
    expect(metrics.errorSuppression.count).toBe(1);
    expect(metrics.webrootClutter.count).toBe(1);

    const analysis = await analyzeRepository(repoPath);
    expect(analysis.summary.overallRisk).toBe("critical");
    expect(analysis.risks.map((r) => r.id)).toContain("sql-concatenation-detected");
    expect(analysis.risks.map((r) => r.id)).toContain("hardcoded-secrets-detected");
  });

  it("computes improved and regressed deltas between baseline and current counts", () => {
    const baseline = {
      scannedFiles: 10,
      testFiles: 0,
      sqlConcatenation: 12,
      unguardedRedirects: 5,
      hardcodedSecrets: 2,
      xssSinks: 4,
      deprecatedRuntimeApis: 1,
      errorSuppression: 3,
      webrootClutter: 2
    };
    const current = {
      ...baseline,
      testFiles: 4,
      unguardedRedirects: 0,
      sqlConcatenation: 12,
      xssSinks: 6
    };
    const deltas = computeMetricDeltas(baseline, current);
    expect(deltas.find((d) => d.metric === "testFiles")).toMatchObject({ delta: 4, direction: "improved" });
    expect(deltas.find((d) => d.metric === "unguardedRedirects")).toMatchObject({ delta: -5, direction: "improved" });
    expect(deltas.find((d) => d.metric === "sqlConcatenation")).toMatchObject({ delta: 0, direction: "unchanged" });
    expect(deltas.find((d) => d.metric === "xssSinks")).toMatchObject({ delta: 2, direction: "regressed" });
  });
});
