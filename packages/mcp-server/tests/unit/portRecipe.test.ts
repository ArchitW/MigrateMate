import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import matter from "gray-matter";
import { describe, expect, it } from "vitest";
import type { RepositoryAnalysis } from "../../src/analyzers/types.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import { matchRecipes } from "../../src/recipes/recipeMatcher.js";
import { handleGeneratePortPlan } from "../../src/tools/generatePortPlan.js";
import { handleRecommendRecipes } from "../../src/tools/recommendRecipes.js";
import { generatePortPlanInputSchema, recommendRecipesInputSchema } from "../../src/tools/schemas.js";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDir, "..", "..", "..", "..");
const cFixturePath = path.resolve(testDir, "..", "fixtures", "c-project");
const jsFixturePath = path.resolve(testDir, "..", "fixtures", "node12-express-no-tests");

describe("port recipe schema and c99-to-rust matching", () => {
  it("validates kind/port fields in both schemas and rejects unknown kind", async () => {
    const recipeSchema = JSON.parse(await readFile(path.join(repoRoot, "schemas", "recipe.schema.json"), "utf8"));
    const indexSchema = JSON.parse(await readFile(path.join(repoRoot, "schemas", "recipe-index.schema.json"), "utf8"));

    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validateRecipe = ajv.compile(recipeSchema);
    const validateIndex = ajv.compile(indexSchema);

    const parsed = matter(await readFile(path.join(repoRoot, "recipes", "c", "language", "c99-to-rust.md"), "utf8"));
    expect(validateRecipe(parsed.data), JSON.stringify(validateRecipe.errors)).toBe(true);
    expect(parsed.data.kind).toBe("port");
    expect(parsed.data.status).toBe("draft");
    expect(parsed.data.freshness).toBeUndefined();

    // Absent kind stays valid (legacy upgrade recipes)
    const { kind: _k, port: _p, ...withoutKind } = parsed.data;
    expect(validateRecipe(withoutKind), JSON.stringify(validateRecipe.errors)).toBe(true);

    // Unknown kind rejected
    expect(validateRecipe({ ...parsed.data, kind: "rewrite" })).toBe(false);

    const cIndex = JSON.parse(await readFile(path.join(repoRoot, "recipes", "c", "index.json"), "utf8"));
    expect(validateIndex(cIndex), JSON.stringify(validateIndex.errors)).toBe(true);
    expect(
      validateIndex({
        ...cIndex,
        recipes: cIndex.recipes.map((r: Record<string, unknown>) => (r.id === "c99-to-rust" ? { ...r, kind: "rewrite" } : r))
      })
    ).toBe(false);
  });

  it("hides draft c99-to-rust by default, surfaces it with includeDrafts:true on C99 fixture, and rejects unrelated 'c'", async () => {
    const tmpCacheRoot = await mkdtemp(path.join(os.tmpdir(), "mm-c99-rec-cache-"));
    const prevCacheDir = process.env.MIGRATEMATE_CACHE_DIR;
    process.env.MIGRATEMATE_CACHE_DIR = tmpCacheRoot;
    try {
      const cIndex = JSON.parse(await readFile(path.join(repoRoot, "recipes", "c", "index.json"), "utf8"));
      const cache = new RecipeCache();
      await cache.writeIndex("c", cIndex);

      const defaultRecs = await handleRecommendRecipes(
        recommendRecipesInputSchema.parse({ repoPath: cFixturePath, includeDrafts: false }),
        { cache }
      );
      expect(defaultRecs.recommendations.map((r) => r.recipeId)).not.toContain("c99-to-rust");

      const draftRecs = await handleRecommendRecipes(
        recommendRecipesInputSchema.parse({ repoPath: cFixturePath, includeDrafts: true }),
        { cache }
      );
      const c99Match = draftRecs.recommendations.find((r) => r.recipeId === "c99-to-rust");
      expect(c99Match).toBeDefined();
      expect(c99Match!.evidence.some((e) => e.toLowerCase().includes("c99"))).toBe(true);

      // JS fixture must NOT recommend c99-to-rust even with includeDrafts:true
      const jsRecs = await handleRecommendRecipes(
        recommendRecipesInputSchema.parse({ repoPath: jsFixturePath, includeDrafts: true }),
        { cache }
      );
      expect(jsRecs.recommendations.map((r) => r.recipeId)).not.toContain("c99-to-rust");

      // Negative test: repo with only the letter "c" in unrelated text must NOT match c99-to-rust
      const unrelatedAnalysis = {
        repoPath: "/tmp/unrelated-calc",
        ecosystem: "general",
        ecosystems: ["general"],
        languages: ["cobol"],
        packageManager: "unknown",
        projectName: "calc-core",
        runtime: { sources: [] },
        dependencies: {},
        devDependencies: {},
        peerDependencies: {},
        optionalDependencies: {},
        frameworks: [],
        testing: { detected: false, frameworks: [], testScripts: [], testFiles: 0, coverageDetected: false, confidence: "none" },
        buildTools: [],
        ci: { detected: false, providers: [], nodeVersions: [] },
        docker: { detected: false, files: [], nodeImages: [] },
        risks: [],
        summary: { overallRisk: "low", riskCount: 0, highCount: 0, mediumCount: 0, lowCount: 0, criticalCount: 0 }
      } as unknown as RepositoryAnalysis;

      const negativeMatches = await matchRecipes(unrelatedAnalysis, cIndex, true);
      expect(negativeMatches.map((m) => m.recipeId)).not.toContain("c99-to-rust");
    } finally {
      if (prevCacheDir === undefined) {
        delete process.env.MIGRATEMATE_CACHE_DIR;
      } else {
        process.env.MIGRATEMATE_CACHE_DIR = prevCacheDir;
      }
      await rm(tmpCacheRoot, { recursive: true, force: true });
    }
  });

  it("keeps generate_port_plan support tier at profile-only heuristics while c99-to-rust is draft", async () => {
    const tmpRepo = await mkdtemp(path.join(os.tmpdir(), "mm-c99-tier-"));
    try {
      await cp(cFixturePath, tmpRepo, { recursive: true });
      const plan = await handleGeneratePortPlan(
        generatePortPlanInputSchema.parse({ repoPath: tmpRepo, targetEcosystem: "rust" })
      );
      expect(plan.supportTier).toBe("profile-only heuristics");
      expect(plan.supportTierReason).toContain("no verified stable port recipe");
    } finally {
      await rm(tmpRepo, { recursive: true, force: true });
    }
  });
});
