import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { analyzeJavaScriptRepo } from "../../src/analyzers/javascript/analyzeJavaScriptRepo.js";
import { readJson } from "../../src/utils/fs.js";
import { matchRecipes } from "../../src/recipes/recipeMatcher.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { generateMigrationPlan } from "../../src/planning/migrationPlanner.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));

async function loadIndex(): Promise<RecipeIndex> {
  return readJson<RecipeIndex>(path.join(rootDir, "recipes", "javascript", "index.json"));
}

describe("generateMigrationPlan", () => {
  it("builds a plan with a safety baseline and ordered steps", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node12-express-no-tests"));
    const index = await loadIndex();
    const recommendations = await matchRecipes(analysis, index);
    const plan = await generateMigrationPlan({ analysis, recommendations });

    expect(plan.title).toBe("Migration Plan for legacy-api");
    expect(plan.overallRisk).toBe("high");
    expect(plan.strategy).toContain("Establish test baseline first");
    expect(plan.preconditions).toEqual([
      "Create a migration branch.",
      "Confirm the application can run locally.",
      "Run existing tests and record baseline results.",
      "Create or update known issues register.",
      "Avoid mixing behavior changes with migration changes."
    ]);

    const first = plan.steps[0];
    expect(first).toMatchObject({
      order: 1,
      title: "Create migration safety baseline",
      type: "practice",
      risk: "low"
    });
    expect(first?.recipeIds).toEqual([
      "add-characterization-tests",
      "known-issues-register",
      "migration-readiness-checklist"
    ]);

    const runtimeStep = plan.steps.find((step) => step.type === "runtime");
    expect(runtimeStep).toMatchObject({ title: "Upgrade runtime", risk: "high", recipeIds: ["node-12-to-18"] });
    expect(runtimeStep?.validation).toEqual(["npm test", "npm run build"]);
    expect(runtimeStep?.rollback).toContain("Revert manifest");

    const libraryStep = plan.steps.find((step) => step.type === "libraries");
    expect(libraryStep?.recipeIds).toContain("replace-request-with-fetch");

    const last = plan.steps[plan.steps.length - 1];
    expect(last).toMatchObject({ type: "validation", title: "Final validation" });
    expect(plan.steps.map((step) => step.order)).toEqual(plan.steps.map((_, index) => index + 1));
  });

  it("uses recipe document metadata and selected recipes", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node12-express-no-tests"));
    analysis.testing = {
      detected: true,
      frameworks: ["vitest"],
      testScripts: ["test"],
      testFiles: 5,
      coverageDetected: true,
      confidence: "high"
    };
    const index = await loadIndex();
    const nodeEntry = index.recipes.find((entry) => entry.id === "node-12-to-18")!;
    const plan = await generateMigrationPlan({
      analysis,
      recommendations: [],
      selectedRecipes: [nodeEntry],
      recipeDocuments: [
        {
          id: "node-12-to-18",
          title: "Upgrade Node.js 12 to Node.js 18",
          frontmatter: {
            validation: { commands: ["npm run ci"] },
            rollback: { strategy: "Revert Node files with git." }
          },
          content: "",
          cached: true
        }
      ],
      target: "node20"
    });

    expect(plan.steps[0]).toMatchObject({ type: "runtime", recipeIds: ["node-12-to-18"] });
    expect(plan.steps[0]?.validation).toEqual(["npm run ci"]);
    expect(plan.steps[0]?.rollback).toBe("Revert Node files with git.");
    expect(plan.strategy).toContain("Target: node20.");
    expect(plan.steps.some((step) => step.title === "Create migration safety baseline")).toBe(false);
  });

  it("includes a baseline assessment step when no recipes match and tests are strong", async () => {
    const analysis = await analyzeJavaScriptRepo(path.join(fixturesDir, "node14-react-jest"));
    const plan = await generateMigrationPlan({ analysis, recommendations: [] });
    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0]).toMatchObject({
      order: 1,
      title: "Baseline repository assessment",
      type: "practice"
    });
  });
});
