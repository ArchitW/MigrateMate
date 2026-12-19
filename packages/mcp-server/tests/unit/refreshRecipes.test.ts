import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES, MigrateMateError } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeSource } from "../../src/recipes/recipeSource.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleRefreshRecipes } from "../../src/tools/refreshRecipes.js";
import { refreshRecipesInputSchema } from "../../src/tools/schemas.js";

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
        tags: ["node"]
      }
    ]
  };
}

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-refresh-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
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

function input(overrides: Record<string, unknown> = {}) {
  return refreshRecipesInputSchema.parse({ ecosystem: "javascript", ...overrides });
}

describe("handleRefreshRecipes", () => {
  it("downloads and caches the index, returning the contract output", async () => {
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(makeIndex()), getRecipe: vi.fn() };
    const result = await handleRefreshRecipes(input(), { source });
    expect(result).toMatchObject({
      ecosystem: "javascript",
      updated: true,
      recipeCount: 1,
      source: { repo: "migratemate/migratemate", branch: "main", basePath: "recipes" }
    });
    expect(result.cachePath).toBe(new RecipeCache().getIndexPath("javascript"));
    expect(new Date(result.cachedAt).toString()).not.toBe("Invalid Date");
    expect(result.warning).toBeUndefined();
  });

  it("uses the valid cache on a second call without force", async () => {
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(makeIndex()), getRecipe: vi.fn() };
    await handleRefreshRecipes(input(), { source });
    const second = await handleRefreshRecipes(input(), { source });
    expect(second.updated).toBe(false);
    expect(source.getIndex).toHaveBeenCalledTimes(1);
  });

  it("bypasses the TTL when force is true", async () => {
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(makeIndex()), getRecipe: vi.fn() };
    await handleRefreshRecipes(input(), { source });
    const forced = await handleRefreshRecipes(input({ force: true }), { source });
    expect(forced.updated).toBe(true);
    expect(source.getIndex).toHaveBeenCalledTimes(2);
  });

  it("uses the source override", async () => {
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(makeIndex()), getRecipe: vi.fn() };
    const result = await handleRefreshRecipes(
      input({ source: { repo: "custom/repo", branch: "dev", basePath: "custom" } }),
      { source }
    );
    expect(result.source).toEqual({ repo: "custom/repo", branch: "dev", basePath: "custom" });
  });

  it("returns a stale cached index with a warning when refresh fails", async () => {
    const goodSource: RecipeSource = { getIndex: vi.fn().mockResolvedValue(makeIndex()), getRecipe: vi.fn() };
    await handleRefreshRecipes(input(), { source: goodSource, now: new Date("2020-01-01T00:00:00.000Z") });
    const failingSource: RecipeSource = {
      getIndex: vi.fn().mockRejectedValue(new MigrateMateError(ERROR_CODES.NETWORK_REQUEST_FAILED, "offline")),
      getRecipe: vi.fn()
    };
    const writeSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const result = await handleRefreshRecipes(input(), { source: failingSource, now: new Date("2026-01-01T00:00:00.000Z") });
    writeSpy.mockRestore();
    expect(result.updated).toBe(false);
    expect(result.recipeCount).toBe(1);
    expect(result.warning).toContain("Using cached index");
  });

  it("throws an actionable error when refresh fails with no cache", async () => {
    const failingSource: RecipeSource = {
      getIndex: vi.fn().mockRejectedValue(new MigrateMateError(ERROR_CODES.NETWORK_REQUEST_FAILED, "offline")),
      getRecipe: vi.fn()
    };
    await expect(handleRefreshRecipes(input(), { source: failingSource })).rejects.toMatchObject({
      code: ERROR_CODES.NETWORK_REQUEST_FAILED
    });
  });
});
