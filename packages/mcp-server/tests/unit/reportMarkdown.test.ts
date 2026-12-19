import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { analyzeJavaScriptRepo } from "../../src/analyzers/javascript/analyzeJavaScriptRepo.js";
import { readJson } from "../../src/utils/fs.js";
import { matchRecipes } from "../../src/recipes/recipeMatcher.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { generateMigrationPlan } from "../../src/planning/migrationPlanner.js";
import { generateReportMarkdown } from "../../src/reports/markdownReport.js";
import { generateMigrationPlanMarkdown } from "../../src/reports/migrationPlanMarkdown.js";
import { generateKnownIssuesMarkdown } from "../../src/reports/knownIssuesMarkdown.js";
import { generateRecommendedRecipesMarkdown } from "../../src/reports/recommendedRecipesMarkdown.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));

describe("report markdown generators", () => {
  it("generates the repository report with all sections", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node12-express-no-tests"));
    const index = await readJson<RecipeIndex>(path.join(rootDir, "recipes", "javascript", "index.json"));
    const recommendations = await matchRecipes(analysis, index);
    const plan = await generateMigrationPlan({ analysis, recommendations });
    const markdown = generateReportMarkdown(analysis, recommendations, plan);

    for (const heading of [
      "# MigrateMate Repository Report",
      "## Summary",
      "## Detected Stack",
      "## Package Manager",
      "## Runtime",
      "## Dependencies",
      "## Testing",
      "## CI/CD",
      "## Docker",
      "## Risks",
      "## Migration Readiness",
      "## Recommended Next Steps"
    ]) {
      expect(markdown).toContain(heading);
    }
    expect(markdown).toContain("legacy-api");
    expect(markdown).toContain("request");
    expect(markdown).toContain("Upgrade Node.js runtime");
  });

  it("generates the migration plan markdown", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node12-express-no-tests"));
    const index = await readJson<RecipeIndex>(path.join(rootDir, "recipes", "javascript", "index.json"));
    const recommendations = await matchRecipes(analysis, index);
    const plan = await generateMigrationPlan({ analysis, recommendations });
    const markdown = generateMigrationPlanMarkdown(plan);
    expect(markdown).toContain("# Migration Plan");
    expect(markdown).toContain("## Strategy");
    expect(markdown).toContain("## Preconditions");
    expect(markdown).toContain("## Steps");
    expect(markdown).toContain("### Step 1: Create migration safety baseline");
    expect(markdown).toContain("#### Risk");
    expect(markdown).toContain("#### Actions");
    expect(markdown).toContain("#### Validation");
    expect(markdown).toContain("#### Rollback");
  });

  it("generates the known issues template", () => {
    const markdown = generateKnownIssuesMarkdown();
    expect(markdown).toContain("# Known Issues Register");
    expect(markdown).toContain("## Existing Bugs");
    expect(markdown).toContain("## Migration Regressions");
    expect(markdown).toContain("| ID | Area | Current Behavior | Expected Behavior | Severity | Migration Action |");
    expect(markdown).toContain("| ID | Step | Behavior Before | Behavior After | Status |");
  });

  it("groups recommended recipes by priority", () => {
    const markdown = generateRecommendedRecipesMarkdown([
      {
        recipeId: "node-12-to-18",
        title: "Upgrade Node.js 12 to Node.js 18",
        priority: "high",
        confidence: "high",
        reason: "Node.js 12 detected.",
        evidence: ["Node.js 12 detected in package.json"],
        risk: "high",
        requiresTests: true
      }
    ]);
    expect(markdown).toContain("# Recommended Recipes");
    expect(markdown).toContain("## High Priority");
    expect(markdown).toContain("## Medium Priority");
    expect(markdown).toContain("## Low Priority");
    expect(markdown).toContain("`node-12-to-18`");
    expect(markdown).toContain("Node.js 12 detected in package.json");
  });
});
