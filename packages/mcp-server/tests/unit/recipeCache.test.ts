import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ERROR_CODES, MigrateMateError } from "../../src/utils/errors.js";
import { RecipeCache, type RecipeCacheMetadata } from "../../src/recipes/recipeCache.js";
import type { RecipeSource } from "../../src/recipes/recipeSource.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";

const SOURCE_CONFIG = { repo: "migratemate/migratemate", branch: "main", basePath: "recipes" };

function makeIndex(): RecipeIndex {
  return {
    schemaVersion: "0.1",
    ecosystem: "javascript",
    generatedAt: "2026-01-01T00:00:00.000Z",
    source: { name: "official", ...SOURCE_CONFIG },
    recipes: []
  };
}

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-cache-"));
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

describe("RecipeCache paths", () => {
  it("uses the documented cache layout", () => {
    const cache = new RecipeCache();
    const base = path.join(path.resolve(process.env.MIGRATEMATE_CACHE_DIR ?? ""), "recipes", "javascript");
    expect(cache.getIndexPath("javascript")).toBe(path.join(base, "index.json"));
    expect(cache.getMetadataPath("javascript")).toBe(path.join(base, "metadata.json"));
    expect(cache.getRecipePath("javascript", "recipes/javascript/runtime/node-12-to-18.md")).toBe(
      path.join(base, "runtime", "node-12-to-18.md")
    );
    expect(cache.getRecipePath("javascript", "runtime/node-12-to-18.md")).toBe(
      path.join(base, "runtime", "node-12-to-18.md")
    );
  });

  it("rejects traversal in recipe paths", () => {
    const cache = new RecipeCache();
    expect(() => cache.getRecipePath("javascript", "../../escape.md")).toThrow(MigrateMateError);
    expect(() => cache.getRecipePath("javascript", "recipes/javascript/../../escape.md")).toThrow(MigrateMateError);
    expect(() => cache.getRecipePath("javascript", "/etc/passwd")).toThrow(MigrateMateError);
  });
});

describe("RecipeCache files", () => {
  it("round-trips index, metadata, and recipe Markdown", async () => {
    const cache = new RecipeCache();
    const index = makeIndex();
    await cache.writeIndex("javascript", index);
    await expect(cache.readIndex("javascript")).resolves.toEqual(index);

    const metadata: RecipeCacheMetadata = {
      ecosystem: "javascript",
      source: SOURCE_CONFIG,
      cachedAt: "2026-01-01T00:00:00.000Z",
      ttlHours: 24
    };
    await cache.writeMetadata("javascript", metadata);
    await expect(cache.readMetadata("javascript")).resolves.toEqual(metadata);

    await expect(cache.readRecipe("javascript", "runtime/missing.md")).resolves.toBeNull();
    await cache.writeRecipe("javascript", "recipes/javascript/runtime/node-12-to-18.md", "# Recipe\n");
    await expect(cache.readRecipe("javascript", "runtime/node-12-to-18.md")).resolves.toBe("# Recipe\n");
  });
});

describe("RecipeCache TTL and refresh", () => {
  it("checks cache validity against the TTL", async () => {
    const cache = new RecipeCache();
    const cachedAt = new Date("2026-01-01T00:00:00.000Z");
    await cache.writeMetadata("javascript", {
      ecosystem: "javascript",
      source: SOURCE_CONFIG,
      cachedAt: cachedAt.toISOString(),
      ttlHours: 24
    });
    await expect(cache.isCacheValid("javascript", { now: cachedAt.getTime() + 23 * 3_600_000 })).resolves.toBe(true);
    await expect(cache.isCacheValid("javascript", { now: cachedAt.getTime() + 24 * 3_600_000 })).resolves.toBe(false);
    await expect(cache.shouldRefresh("javascript", true)).resolves.toBe(true);
  });

  it("downloads and caches when the cache is empty", async () => {
    const cache = new RecipeCache();
    const index = makeIndex();
    const source: RecipeSource = {
      getIndex: vi.fn().mockResolvedValue(index),
      getRecipe: vi.fn()
    };
    const result = await cache.resolveIndex(source, "javascript", { source: SOURCE_CONFIG });
    expect(result.updated).toBe(true);
    expect(result.stale).toBe(false);
    expect(source.getIndex).toHaveBeenCalledTimes(1);
    await expect(cache.readIndex("javascript")).resolves.toEqual(index);
  });

  it("uses a valid cache without calling the source", async () => {
    const cache = new RecipeCache();
    const index = makeIndex();
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(index), getRecipe: vi.fn() };
    const now = new Date("2026-06-01T00:00:00.000Z");
    await cache.writeIndex("javascript", index);
    await cache.writeMetadata("javascript", {
      ecosystem: "javascript",
      source: SOURCE_CONFIG,
      cachedAt: now.toISOString(),
      ttlHours: 24
    });
    const result = await cache.resolveIndex(source, "javascript", {
      source: SOURCE_CONFIG,
      now: now.getTime() + 3_600_000
    });
    expect(result).toMatchObject({ updated: false, stale: false });
    expect(source.getIndex).not.toHaveBeenCalled();
  });

  it("bypasses the TTL when force is true", async () => {
    const cache = new RecipeCache();
    const index = makeIndex();
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(index), getRecipe: vi.fn() };
    const now = new Date("2026-06-01T00:00:00.000Z");
    await cache.writeIndex("javascript", index);
    await cache.writeMetadata("javascript", {
      ecosystem: "javascript",
      source: SOURCE_CONFIG,
      cachedAt: now.toISOString(),
      ttlHours: 24
    });
    const result = await cache.resolveIndex(source, "javascript", { source: SOURCE_CONFIG, force: true, now });
    expect(result.updated).toBe(true);
    expect(source.getIndex).toHaveBeenCalledTimes(1);
  });

  it("falls back to stale cache with a warning when refresh fails", async () => {
    const cache = new RecipeCache();
    const index = makeIndex();
    const source: RecipeSource = {
      getIndex: vi.fn().mockRejectedValue(new MigrateMateError(ERROR_CODES.NETWORK_REQUEST_FAILED, "offline")),
      getRecipe: vi.fn()
    };
    await cache.writeIndex("javascript", index);
    await cache.writeMetadata("javascript", {
      ecosystem: "javascript",
      source: SOURCE_CONFIG,
      cachedAt: "2020-01-01T00:00:00.000Z",
      ttlHours: 24
    });
    const writeSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const result = await cache.resolveIndex(source, "javascript", { source: SOURCE_CONFIG });
    expect(result.stale).toBe(true);
    expect(result.updated).toBe(false);
    expect(result.warning).toContain("Using cached index");
    expect(result.index).toEqual(index);
    writeSpy.mockRestore();
  });

  it("throws an actionable error when no cache exists and refresh fails", async () => {
    await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
    const cache = new RecipeCache();
    const source: RecipeSource = {
      getIndex: vi.fn().mockRejectedValue(new MigrateMateError(ERROR_CODES.NETWORK_REQUEST_FAILED, "offline")),
      getRecipe: vi.fn()
    };
    const result = cache.resolveIndex(source, "javascript", { source: SOURCE_CONFIG });
    await expect(result).rejects.toMatchObject({ code: ERROR_CODES.NETWORK_REQUEST_FAILED });
    await expect(result).rejects.toThrow(/No cached recipe index exists/);
  });

  it("refreshes when the source changes even if TTL is valid", async () => {
    const cache = new RecipeCache();
    const index = makeIndex();
    const otherIndex: RecipeIndex = {
      ...index,
      source: { name: "custom", repo: "other/repo", branch: "dev", basePath: "recipes" }
    };
    const source: RecipeSource = { getIndex: vi.fn().mockResolvedValue(otherIndex), getRecipe: vi.fn() };
    const now = new Date("2026-06-01T00:00:00.000Z");
    await cache.writeIndex("javascript", index);
    await cache.writeMetadata("javascript", {
      ecosystem: "javascript",
      source: SOURCE_CONFIG,
      cachedAt: now.toISOString(),
      ttlHours: 24
    });
    const result = await cache.resolveIndex(source, "javascript", {
      source: { repo: "other/repo", branch: "dev", basePath: "recipes" },
      now: now.getTime() + 1_000
    });
    expect(result.updated).toBe(true);
    expect(result.index).toEqual(otherIndex);
    expect(source.getIndex).toHaveBeenCalledTimes(1);
  });
});
