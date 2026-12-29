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

  it("matches dependencies case-insensitively, handles < ranges, and ignores repoPath in indicators", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node12-express-no-tests"));
    const customAnalysis = {
      ...analysis,
      repoPath: "/tmp/secret-indicator-folder",
      dependencies: { Request: "2.88.2" },
      runtime: { ...analysis.runtime, node: "18.0.0" }
    };
    const index: RecipeIndex = {
      schemaVersion: "0.1",
      ecosystem: "javascript",
      generatedAt: "2026-12-19T00:00:00.000Z",
      source: { name: "official", repo: "ArchitW/MigrateMate", branch: "main", basePath: "recipes" },
      recipes: [
        {
          id: "case-match-request",
          title: "Case-insensitive request",
          description: "Matches mixed-case dependency",
          path: "recipes/javascript/libraries/replace-request-with-fetch.md",
          category: "library",
          risk: "medium",
          status: "stable",
          requiresTests: true,
          tags: ["request"],
          applicability: { packageDependencies: ["request"] }
        },
        {
          id: "below-18-only",
          title: "Node below 18",
          description: "Should not match Node 18",
          path: "recipes/javascript/runtime/node-12-to-18.md",
          category: "runtime",
          risk: "high",
          status: "stable",
          requiresTests: true,
          tags: ["node"],
          source: { name: "node", versionRange: "<18" },
          applicability: { indicators: ["secret-indicator-folder"] }
        }
      ]
    };
    const matches = await matchRecipes(customAnalysis, index);
    expect(matches.map((m) => m.recipeId)).toEqual(["case-match-request"]);
  });

  it("excludes upgrade recipes when the repository is already at or past the target version", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "deprecated-request-package"));
    const index = await loadIndex();
    const updatedAnalysis = {
      ...analysis,
      dependencies: { ...analysis.dependencies, axios: "^1.0.0" },
      devDependencies: { ...analysis.devDependencies, jest: "^29.4.1" },
      runtime: { ...analysis.runtime, node: "20.0.0" }
    };
    const matches = await matchRecipes(updatedAnalysis, index);
    const ids = matches.map((m) => m.recipeId);
    expect(ids).not.toContain("upgrade-axios-0-to-1");
    expect(ids).not.toContain("jest-26-to-29");
    expect(ids).not.toContain("node-12-to-18");

    const lowerBoundAnalysis = {
      ...analysis,
      runtime: { ...analysis.runtime, node: ">=12", sources: ["package.json"] }
    };
    const lowerMatches = await matchRecipes(lowerBoundAnalysis, index);
    expect(lowerMatches.map((m) => m.recipeId)).toContain("node-12-to-18");
  });
});
