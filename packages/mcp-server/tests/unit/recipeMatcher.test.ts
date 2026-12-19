import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { analyzeJavaScriptRepo } from "../../src/analyzers/javascript/analyzeJavaScriptRepo.js";
import { readJson } from "../../src/utils/fs.js";
import { matchRecipes } from "../../src/recipes/recipeMatcher.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));

async function loadIndex(): Promise<RecipeIndex> {
  return readJson<RecipeIndex>(path.join(rootDir, "recipes", "javascript", "index.json"));
}

describe("matchRecipes", () => {
  it("recommends matching recipes for the legacy Node 12 repository", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node12-express-no-tests"));
    const index = await loadIndex();
    const recommendations = await matchRecipes(analysis, index);
    const node = recommendations.find((item) => item.recipeId === "node-12-to-18");
    expect(node).toMatchObject({
      priority: "high",
      confidence: "high",
      risk: "high",
      requiresTests: true
    });
    expect(node?.evidence.some((item) => item.includes("Node.js 12 detected"))).toBe(true);
    expect(node?.evidence).toContain("File package.json exists");
    expect(node?.reason.length).toBeGreaterThan(10);

    const request = recommendations.find((item) => item.recipeId === "replace-request-with-fetch");
    expect(request).toMatchObject({ priority: "medium", confidence: "high", risk: "medium" });
    expect(request?.evidence).toContain("Dependency 'request' found in dependencies at version 2.88.2");
    expect(recommendations[0]?.recipeId).toBe("node-12-to-18");
  });

  it("excludes drafts by default and deprecated recipes always", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node12-express-no-tests"));
    const base = await loadIndex();
    const index: RecipeIndex = {
      ...base,
      recipes: [
        ...base.recipes,
        {
          ...base.recipes[0]!,
          id: "draft-node-recipe",
          title: "Draft Node recipe",
          status: "draft",
          tags: ["node"]
        },
        {
          ...base.recipes[0]!,
          id: "deprecated-node-recipe",
          title: "Deprecated Node recipe",
          status: "deprecated",
          tags: ["node"]
        }
      ]
    };
    const withoutDrafts = await matchRecipes(analysis, index);
    expect(withoutDrafts.map((item) => item.recipeId)).not.toContain("draft-node-recipe");
    expect(withoutDrafts.map((item) => item.recipeId)).not.toContain("deprecated-node-recipe");

    const withDrafts = await matchRecipes(analysis, index, true);
    expect(withDrafts.map((item) => item.recipeId)).toContain("draft-node-recipe");
    expect(withDrafts.map((item) => item.recipeId)).not.toContain("deprecated-node-recipe");
  });
});
