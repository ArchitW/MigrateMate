import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleGenerateReport } from "../../src/tools/generateReport.js";
import { generateReportInputSchema } from "../../src/tools/schemas.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));
let tempRoot: string;
let repoPath: string;
let exampleIndex: RecipeIndex;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-report-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
  exampleIndex = JSON.parse(
    await readFile(path.join(rootDir, "recipes", "javascript", "index.json"), "utf8")
  ) as RecipeIndex;
});

beforeEach(async () => {
  await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
  repoPath = await mkdtemp(path.join(tempRoot, "repo-"));
  await copyFile(
    path.join(fixturesDir, "node12-express-no-tests", "package.json"),
    path.join(repoPath, "package.json")
  );
  await copyFile(path.join(fixturesDir, "node12-express-no-tests", "Dockerfile"), path.join(repoPath, "Dockerfile"));
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

function input(overrides: Record<string, unknown> = {}) {
  return generateReportInputSchema.parse({ repoPath, ...overrides });
}

describe("handleGenerateReport", () => {
  it("writes the four report files under .migratemate", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    const result = await handleGenerateReport(input(), { cache });
    expect(result.repoPath).toBe(path.resolve(repoPath));
    expect(result.outputPath).toBe(path.join(path.resolve(repoPath), ".migratemate"));
    expect(result.files).toEqual([
      { path: path.join(path.resolve(repoPath), ".migratemate", "report.md"), type: "report" },
      { path: path.join(path.resolve(repoPath), ".migratemate", "migration-plan.md"), type: "migration-plan" },
      { path: path.join(path.resolve(repoPath), ".migratemate", "known-issues.md"), type: "known-issues" },
      { path: path.join(path.resolve(repoPath), ".migratemate", "recommended-recipes.md"), type: "recipes" }
    ]);
    const report = await readFile(result.files[0]!.path, "utf8");
    expect(report).toContain("# MigrateMate Repository Report");
    expect(report).toContain("## Missing Skills");
    expect(report).toContain("`express`");
    const recipes = await readFile(result.files[3]!.path, "utf8");
    expect(recipes).toContain("node-12-to-18");
  });

  it("skips recommended-recipes.md when includeRecipes is false", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    const result = await handleGenerateReport(input({ includeRecipes: false }), { cache });
    expect(result.files.map((file) => file.type)).toEqual(["report", "migration-plan", "known-issues"]);
  });

  it("respects overwrite and blocks unsafe output paths", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    await handleGenerateReport(input(), { cache });
    await expect(handleGenerateReport(input(), { cache })).rejects.toMatchObject({
      code: ERROR_CODES.REPORT_FILE_EXISTS
    });
    await expect(handleGenerateReport(input({ overwrite: true }), { cache })).resolves.toMatchObject({
      files: expect.arrayContaining([expect.objectContaining({ type: "report" })])
    });
    await expect(handleGenerateReport(input({ outputPath: "../outside" }), { cache })).rejects.toMatchObject({
      code: ERROR_CODES.REPORT_PATH_UNSAFE
    });
  });
});
