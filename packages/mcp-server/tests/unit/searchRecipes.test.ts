import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleSearchRecipes } from "../../src/tools/searchRecipes.js";
import { searchRecipesInputSchema } from "../../src/tools/schemas.js";

function makeIndex(): RecipeIndex {
  return {
    schemaVersion: "0.1",
    ecosystem: "javascript",
    generatedAt: "2026-12-19T00:00:00.000Z",
    source: { name: "official", repo: "migratemate/migratemate", branch: "main", basePath: "recipes" },
    recipes: [
      {
        id: "node-12-to-18",
        title: "Upgrade Node.js 12 to Node.js 18",
        description: "Upgrade Node.js 12 to 18.",
        path: "recipes/javascript/runtime/node-12-to-18.md",
        category: "runtime",
        risk: "high",
        status: "stable",
        requiresTests: true,
        tags: ["node", "runtime"]
      },
      {
        id: "replace-request-with-fetch",
        title: "Replace deprecated request package with fetch",
        description: "Migrate away from request.",
        path: "recipes/javascript/libraries/replace-request-with-fetch.md",
        category: "library",
        risk: "medium",
        status: "stable",
        requiresTests: true,
        tags: ["request", "fetch"]
      }
    ]
  };
}

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-search-tool-"));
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

function input(overrides: Record<string, unknown> = {}) {
  return searchRecipesInputSchema.parse({ ecosystem: "javascript", ...overrides });
}

describe("handleSearchRecipes", () => {
  it("searches the cached index and returns matches", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", makeIndex());
    const result = await handleSearchRecipes(input({ query: "node", risk: "high" }), { cache });
    expect(result.matches.map((recipe) => recipe.id)).toEqual(["node-12-to-18"]);
  });

  it("suggests refresh_recipes when no index is cached", async () => {
    const cache = new RecipeCache();
    await rm(cache.getIndexPath("javascript"), { force: true });
    await expect(handleSearchRecipes(input(), { cache })).rejects.toMatchObject({
      code: ERROR_CODES.RECIPE_INDEX_NOT_FOUND
    });
    await expect(handleSearchRecipes(input(), { cache })).rejects.toThrow(/refresh_recipes/);
  });

  it("uses a provided index directly", async () => {
    const result = await handleSearchRecipes(input({ category: "library" }), { index: makeIndex() });
    expect(result.matches.map((recipe) => recipe.id)).toEqual(["replace-request-with-fetch"]);
  });
});
