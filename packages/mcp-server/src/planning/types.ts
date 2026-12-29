import type { RepositoryAnalysis } from "../analyzers/types.js";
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
  | "shim-cleanup"
  | "validation";

export type PlanRisk = "low" | "medium" | "high" | "critical";
export type PainCategory = "security" | "debt" | "stability" | "performance";

export interface PlannerInput {
  analysis: RepositoryAnalysis;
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
  painCategory?: PainCategory;
  recipeIds: string[];
  actions: string[];
  validation: string[];
  exitCriteria?: string[];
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
