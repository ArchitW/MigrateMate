import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeSource } from "../../src/recipes/recipeSource.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleGenerateMigrationPlan } from "../../src/tools/generateMigrationPlan.js";
import { generateMigrationPlanInputSchema } from "../../src/tools/schemas.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));
let tempRoot: string;
let exampleIndex: RecipeIndex;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-plan-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
  const { readFile } = await import("node:fs/promises");
  exampleIndex = JSON.parse(
    await readFile(path.join(rootDir, "recipes", "javascript", "index.json"), "utf8")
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
  return generateMigrationPlanInputSchema.parse({ repoPath, ...overrides });
}

describe("handleGenerateMigrationPlan", () => {
  it("uses recommended recipes when recipeIds are omitted", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    const plan = await handleGenerateMigrationPlan(input(path.join(fixturesDir, "node12-express-no-tests")), { cache });
    expect("steps" in plan).toBe(true);
    if ("steps" in plan) {
      expect(plan.title).toBe("Migration Plan for legacy-api");
      expect(plan.steps.some((step) => step.recipeIds.includes("node-12-to-18"))).toBe(true);
    }
  });

  it("loads selected recipe documents and returns markdown", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    const markdown = [
      "---",
      "id: node-12-to-18",
      "title: Upgrade Node.js 12 to Node.js 18",
      "validation:",
      "  commands:",
      "    - npm run ci",
      "rollback:",
      "  strategy: Revert Node files with git.",
      "---",
      "",
      "Recipe body"
    ].join("\n");
    const source: RecipeSource = { getIndex: vi.fn(), getRecipe: vi.fn().mockResolvedValue(markdown) };
    const result = await handleGenerateMigrationPlan(
      input(path.join(fixturesDir, "node12-express-no-tests"), {
        recipeIds: ["node-12-to-18"],
        target: "node20",
        outputFormat: "markdown"
      }),
      { cache, source }
    );
    expect("markdown" in result).toBe(true);
    if ("markdown" in result) {
      expect(result.markdown).toContain("# Migration Plan for legacy-api");
      expect(result.markdown).toContain("Target: node20.");
      expect(result.markdown).toContain("`npm run ci`");
      expect(result.markdown).toContain("Revert Node files with git.");
    }
  });

  it("throws when a selected recipe ID is unknown", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    await expect(
      handleGenerateMigrationPlan(
        input(path.join(fixturesDir, "node12-express-no-tests"), { recipeIds: ["missing-recipe"] }),
        { cache }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.RECIPE_NOT_FOUND });
  });
});
