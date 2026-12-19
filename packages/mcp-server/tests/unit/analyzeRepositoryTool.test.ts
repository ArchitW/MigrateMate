import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { handleAnalyzeRepository } from "../../src/tools/analyzeRepository.js";
import { analyzeRepositoryInputSchema } from "../../src/tools/schemas.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-analyze-tool-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("handleAnalyzeRepository", () => {
  it("returns the full analysis for a repository", async () => {
    const input = analyzeRepositoryInputSchema.parse({
      repoPath: path.join(fixturesDir, "node12-express-no-tests")
    });
    const analysis = await handleAnalyzeRepository(input);
    expect(analysis.ecosystem).toBe("javascript");
    expect(analysis.frameworks).toEqual(["express"]);
    expect(analysis.docker.nodeImages).toEqual(["node:12"]);
    expect(analysis.summary.overallRisk).toBe("high");
  });

  it("handles invalid repository errors", async () => {
    const missing = analyzeRepositoryInputSchema.parse({ repoPath: path.join(tempRoot, "missing") });
    await expect(handleAnalyzeRepository(missing)).rejects.toMatchObject({ code: ERROR_CODES.INVALID_REPO_PATH });

    const emptyRepo = await mkdtemp(path.join(tempRoot, "empty-"));
    const empty = analyzeRepositoryInputSchema.parse({ repoPath: emptyRepo });
    const analysis = await handleAnalyzeRepository(empty);
    expect(analysis.ecosystem).toBe("general");
    expect(analysis.warnings?.[0]).toContain("No recognized project manifest");
    expect(analysis.risks.map((risk) => risk.id)).toContain("no-project-manifest");
  });
});
