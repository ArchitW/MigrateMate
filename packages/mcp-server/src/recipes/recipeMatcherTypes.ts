import type { RecipeRisk } from "./recipeTypes.js";

export type RecommendationPriority = "low" | "medium" | "high";
export type RecommendationConfidence = "low" | "medium" | "high";

export interface RecipeRecommendation {
  recipeId: string;
  title: string;
  priority: RecommendationPriority;
  confidence: RecommendationConfidence;
  reason: string;
  evidence: string[];
  risk: RecipeRisk;
  requiresTests: boolean;
}
