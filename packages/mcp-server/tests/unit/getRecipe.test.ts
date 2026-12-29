import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeSource } from "../../src/recipes/recipeSource.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleGetRecipe } from "../../src/tools/getRecipe.js";
import { getRecipeInputSchema } from "../../src/tools/schemas.js";

const MARKDOWN = `---
title: Upgrade Node.js 12 to Node.js 18
category: runtime
risk: high
---

# Upgrade Node.js 12 to Node.js 18

Body text.
`;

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
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-get-recipe-"));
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
  return getRecipeInputSchema.parse({ ecosystem: "javascript", id: "node-12-to-18", ...overrides });
}

describe("handleGetRecipe", () => {
  it("downloads, caches, and parses a recipe when not cached", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", makeIndex());
    const source: RecipeSource = { getIndex: vi.fn(), getRecipe: vi.fn().mockResolvedValue(MARKDOWN) };
    const result = await handleGetRecipe(input(), { cache, source });
    expect(result).toMatchObject({
      id: "node-12-to-18",
      title: "Upgrade Node.js 12 to Node.js 18",
      cached: false,
      sourceUrl:
        "https://raw.githubusercontent.com/migratemate/migratemate/main/recipes/javascript/runtime/node-12-to-18.md"
    });
    expect(result.frontmatter).toMatchObject({ category: "runtime", risk: "high" });
    expect(result.content).toContain("Body text.");
    await expect(cache.readRecipe("javascript", "runtime/node-12-to-18.md")).resolves.toBe(MARKDOWN);
  });

  it("reads the cached Markdown when refresh is false", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", makeIndex());
    await cache.writeRecipe("javascript", "recipes/javascript/runtime/node-12-to-18.md", MARKDOWN);
    const source: RecipeSource = { getIndex: vi.fn(), getRecipe: vi.fn() };
    const result = await handleGetRecipe(input(), { cache, source });
    expect(result.cached).toBe(true);
    expect(source.getRecipe).not.toHaveBeenCalled();
  });

  it("re-downloads when refresh is true", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", makeIndex());
    await cache.writeRecipe("javascript", "recipes/javascript/runtime/node-12-to-18.md", MARKDOWN);
    const source: RecipeSource = { getIndex: vi.fn(), getRecipe: vi.fn().mockResolvedValue(MARKDOWN) };
    const result = await handleGetRecipe(input({ refresh: true }), { cache, source });
    expect(result.cached).toBe(false);
    expect(source.getRecipe).toHaveBeenCalledTimes(1);
  });

  it("returns RECIPE_NOT_FOUND for unknown IDs", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", makeIndex());
    await expect(handleGetRecipe(input({ id: "missing" }), { cache })).rejects.toMatchObject({
      code: ERROR_CODES.RECIPE_NOT_FOUND
    });
  });

  it("auto-refreshes a missing index when source or refresh is provided", async () => {
    const cache = new RecipeCache();
    const source: RecipeSource = {
      getIndex: vi.fn().mockResolvedValue(makeIndex()),
      getRecipe: vi.fn().mockResolvedValue(MARKDOWN)
    };
    const result = await handleGetRecipe(input({ refresh: true }), { cache, source });
    expect(source.getIndex).toHaveBeenCalledTimes(1);
    expect(result.id).toBe("node-12-to-18");
  });

  it("falls back to bundled JavaScript recipes when offline with an empty cache", async () => {
    const cache = new RecipeCache();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    try {
      const result = await handleGetRecipe(input({ id: "node-12-to-18" }), { cache });
      expect(result.id).toBe("node-12-to-18");
      expect(result.cached).toBe(false);
      expect(result.content).toContain("## Migration Steps");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
