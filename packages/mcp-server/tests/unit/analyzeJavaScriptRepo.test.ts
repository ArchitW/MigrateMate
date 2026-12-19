import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyzeJavaScriptRepo } from "../../src/analyzers/javascript/analyzeJavaScriptRepo.js";
import { ERROR_CODES } from "../../src/utils/errors.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-analyze-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("analyzeJavaScriptRepo", () => {
  it("returns a full analysis for the legacy Node 12 fixture", async () => {
    const repo = path.join(fixturesDir, "node12-express-no-tests");
    const analysis = await analyzeJavaScriptRepo(repo);
    expect(analysis.repoPath).toBe(path.resolve(repo));
    expect(analysis.ecosystem).toBe("javascript");
    expect(analysis.languages).toEqual(["javascript"]);
    expect(analysis.packageManager).toBe("unknown");
    expect(analysis.runtime.node).toBe("12.x");
    expect(analysis.runtime.sources).toEqual(["package.json engines.node", "Dockerfile"]);
    expect(analysis.packageJson).toMatchObject({ name: "legacy-api", version: "1.0.0", private: true });
    expect(analysis.dependencies).toEqual({ express: "4.16.0", request: "2.88.2" });
    expect(analysis.frameworks).toEqual(["express"]);
    expect(analysis.testing).toMatchObject({ detected: false, frameworks: [], confidence: "none" });
    expect(analysis.ci).toEqual({ detected: false, providers: [], nodeVersions: [] });
    expect(analysis.docker).toEqual({ detected: true, nodeImages: ["node:12"] });
    const riskIds = analysis.risks.map((risk) => risk.id);
    expect(riskIds).toContain("runtime-node-12");
    expect(riskIds).toContain("deprecated-request");
    expect(riskIds).toContain("test-confidence-none");
    expect(analysis.summary).toEqual({
      overallRisk: "high",
      testConfidence: "none",
      migrationReadiness: "low"
    });
  });

  it("analyzes the TypeScript Next.js fixture", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "typescript-nextjs"));
    expect(analysis.languages).toEqual(["javascript", "typescript"]);
    expect(analysis.frameworks).toEqual(["react", "nextjs"]);
    expect(analysis.buildTools).toEqual(["typescript"]);
    expect(analysis.docker).toEqual({ detected: false, nodeImages: [] });
  });

  it("reports multiple lockfiles and picks the primary package manager", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "multiple-lockfiles"));
    expect(analysis.packageManager).toBe("yarn");
    expect(analysis.risks.map((risk) => risk.id)).toContain("multiple-lockfiles-detected");
  });

  it("throws for invalid repositories", async () => {
    await expect(analyzeJavaScriptRepo(path.join(tempRoot, "missing"))).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_REPO_PATH
    });
    const emptyRepo = await mkdtemp(path.join(tempRoot, "no-package-"));
    await expect(analyzeJavaScriptRepo(emptyRepo)).rejects.toMatchObject({
      code: ERROR_CODES.PACKAGE_JSON_NOT_FOUND
    });
    const badRepo = await mkdtemp(path.join(tempRoot, "bad-package-"));
    await writeFile(path.join(badRepo, "package.json"), "{bad");
    await expect(analyzeJavaScriptRepo(badRepo)).rejects.toMatchObject({
      code: ERROR_CODES.PACKAGE_JSON_INVALID
    });
  });
});
