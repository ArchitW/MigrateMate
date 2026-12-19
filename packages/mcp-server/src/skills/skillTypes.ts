export type Ecosystem = "javascript";

export type RecipeRisk = "low" | "medium" | "high" | "critical";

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
