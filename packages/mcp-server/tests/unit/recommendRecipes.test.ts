import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES, MigrateMateError } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeSource } from "../../src/recipes/recipeSource.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleRecommendRecipes } from "../../src/tools/recommendRecipes.js";
import { recommendRecipesInputSchema } from "../../src/tools/schemas.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));
let tempRoot: string;
let exampleIndex: RecipeIndex;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-recommend-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
  exampleIndex = JSON.parse(
    await (await import("node:fs/promises")).readFile(path.join(rootDir, "recipes", "javascript", "index.json"), "utf8")
  ) as RecipeIndex;
});

beforeEach(async () => {
  await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

function input(repoPath: string, overrides: Record<string, unknown> = {}) {
  return recommendRecipesInputSchema.parse({ repoPath, ...overrides });
}

describe("handleRecommendRecipes", () => {
  it("returns recommendations using the cached index", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    const result = await handleRecommendRecipes(
      input(path.join(fixturesDir, "node12-express-no-tests")),
      { cache }
    );
    expect(result.repoPath).toBe(path.resolve(fixturesDir, "node12-express-no-tests"));
    expect(result.recommendations.map((item) => item.recipeId)).toContain("node-12-to-18");
    expect(result.recommendations.map((item) => item.recipeId)).toContain("replace-request-with-fetch");
  });

  it("refreshes with the source first when refreshRecipes is true", async () => {
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(exampleIndex), getRecipe: vi.fn() };
    const result = await handleRecommendRecipes(
      input(path.join(fixturesDir, "node12-express-no-tests"), { refreshRecipes: true }),
      { source }
    );
    expect(source.getIndex).toHaveBeenCalledTimes(1);
    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  it("refreshes automatically when no index is cached", async () => {
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(exampleIndex), getRecipe: vi.fn() };
    const result = await handleRecommendRecipes(
      input(path.join(fixturesDir, "node12-express-no-tests")),
      { source }
    );
    expect(source.getIndex).toHaveBeenCalledTimes(1);
    expect(result.recommendations.map((item) => item.recipeId)).toContain("node-12-to-18");
  });

  it("returns a warning with no recommendations when no index is cached and refresh fails", async () => {
    const source: RecipeSource = {
      getIndex: vi.fn().mockRejectedValue(new MigrateMateError(ERROR_CODES.NETWORK_REQUEST_FAILED, "offline")),
      getRecipe: vi.fn()
    };
    const result = await handleRecommendRecipes(
      input(path.join(fixturesDir, "node12-express-no-tests")),
      { source }
    );
    expect(result.recommendations).toEqual([]);
    expect(result.ecosystems).toEqual(["javascript"]);
    expect(result.warnings?.[0]).toContain("No recipe index is available for javascript");
    expect(result.missingSkills.map((item) => item.dependency)).toEqual(["express", "request"]);
  });
});
