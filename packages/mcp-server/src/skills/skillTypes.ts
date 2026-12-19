import type { Ecosystem } from "../ecosystems.js";
import type { RecipeRisk } from "../recipes/recipeTypes.js";

export type { Ecosystem, RecipeRisk };

export type DependencyType = "dependencies" | "devDependencies";

/**
 * A dependency in the repository that no active skill (recipe) covers.
 */
export interface MissingSkill {
  dependency: string;
  version: string;
  dependencyType: DependencyType;
  reason: string;
}
