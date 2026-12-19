import type { JavaScriptRepoAnalysis } from "../analyzers/javascript/types.js";
import type { RecipeRecommendation } from "../recipes/recipeMatcherTypes.js";
import type { RecipeDocument, RecipeIndexEntry } from "../recipes/recipeTypes.js";

export type MigrationPlanStepType =
  | "practice"
  | "testing"
  | "runtime"
  | "package-manager"
  | "build-tools"
  | "libraries"
  | "frameworks"
  | "module-system"
  | "architecture"
  | "validation";

export type PlanRisk = "low" | "medium" | "high" | "critical";

export interface PlannerInput {
  analysis: JavaScriptRepoAnalysis;
  recommendations: RecipeRecommendation[];
  selectedRecipes?: RecipeIndexEntry[];
  /** Full recipe documents used to read validation and rollback metadata. */
  recipeDocuments?: RecipeDocument[];
  target?: string;
}

export interface MigrationPlanStep {
  order: number;
  title: string;
  type: MigrationPlanStepType;
  risk: PlanRisk;
  recipeIds: string[];
  actions: string[];
  validation: string[];
  rollback: string;
}

export interface MigrationPlanOutput {
  repoPath: string;
  title: string;
  overallRisk: PlanRisk;
  strategy: string;
  preconditions: string[];
  steps: MigrationPlanStep[];
}
