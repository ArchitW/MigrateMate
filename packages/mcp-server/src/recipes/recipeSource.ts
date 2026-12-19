import type { Ecosystem, RecipeIndex } from "./recipeTypes.js";

/**
 * Default official recipe source configuration.
 */
export const DEFAULT_RECIPE_SOURCE = {
  name: "official",
  repo: "migratemate/migratemate",
  branch: "main",
  basePath: "recipes"
} as const;

export interface RecipeSourceConfig {
  repo: string;
  branch?: string;
  basePath?: string;
}

/**
 * Abstraction for a recipe index and recipe Markdown provider.
 */
export interface RecipeSource {
  /**
   * Downloads the recipe index for the given ecosystem.
   */
  getIndex(ecosystem: Ecosystem): Promise<RecipeIndex>;
  /**
   * Downloads one recipe Markdown file by its repository-relative path.
   */
  getRecipe(path: string): Promise<string>;
}
