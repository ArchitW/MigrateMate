import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import { getRecipeEntry, listRecipes, loadRecipeIndex, validateRecipeIndex } from "../../src/recipes/recipeIndex.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";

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
        tags: ["node"],
        source: { name: "node", versionRange: "12.x" },
        target: { name: "node", versionRange: "18.x" },
        applicability: { files: ["package.json"] }
      }
    ]
  };
}

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-index-"));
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

describe("recipeIndex", () => {
  it("loads and validates the cached index", async () => {
    const cache = new RecipeCache();
    const index = makeIndex();
    await cache.writeIndex("javascript", index);
    await expect(loadRecipeIndex("javascript", cache)).resolves.toEqual(index);
  });

  it("returns an actionable error when the index is missing", async () => {
    const cache = new RecipeCache();
    await rm(cache.getIndexPath("javascript"), { force: true });
    await expect(loadRecipeIndex("javascript", cache)).rejects.toMatchObject({
      code: ERROR_CODES.RECIPE_INDEX_NOT_FOUND
    });
    await expect(loadRecipeIndex("javascript", cache)).rejects.toThrow(/refresh_recipes/);
  });

  it("rejects an invalid index", () => {
    const invalid = { schemaVersion: "0.1", ecosystem: "javascript", generatedAt: "2026-12-19T00:00:00.000Z", recipes: [] };
    expect(() => validateRecipeIndex(invalid)).toThrow(
      expect.objectContaining({ code: ERROR_CODES.RECIPE_INDEX_INVALID })
    );
    expect(() => validateRecipeIndex({ ...makeIndex(), extra: true })).toThrow(
      expect.objectContaining({ code: ERROR_CODES.RECIPE_INDEX_INVALID })
    );
  });

  it("finds entries by id and lists all recipes", () => {
    const index = makeIndex();
    expect(getRecipeEntry(index, "node-12-to-18")?.title).toBe("Upgrade Node.js 12 to Node.js 18");
    expect(getRecipeEntry(index, "missing")).toBeNull();
    expect(listRecipes(index).map((entry) => entry.id)).toEqual(["node-12-to-18"]);
  });
});
