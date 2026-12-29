import { RecipeCache } from "../recipes/recipeCache.js";
import { loadBundledRecipeIndex } from "../recipes/bundledRecipes.js";
import { loadRecipeIndex } from "../recipes/recipeIndex.js";
import { searchRecipes } from "../recipes/recipeSearch.js";
import type { RecipeIndex, RecipeIndexEntry } from "../recipes/recipeTypes.js";
import { ERROR_CODES, isMigrateMateError } from "../utils/errors.js";
import type { SearchRecipesInput } from "./schemas.js";

export interface SearchRecipesOutput {
  matches: RecipeIndexEntry[];
}

export interface SearchRecipesDeps {
  cache?: RecipeCache;
  index?: RecipeIndex;
}

/**
 * Searches the cached recipe index (or bundled index when uncached) using the
 * search_recipes contract filters.
 */
export async function handleSearchRecipes(
  input: SearchRecipesInput,
  deps: SearchRecipesDeps = {}
): Promise<SearchRecipesOutput> {
  const cache = deps.cache ?? new RecipeCache();
  let index = deps.index;
  if (!index) {
    try {
      index = await loadRecipeIndex(input.ecosystem, cache);
    } catch (error) {
      if (isMigrateMateError(error) && error.code === ERROR_CODES.RECIPE_INDEX_NOT_FOUND && !deps.cache) {
        index = loadBundledRecipeIndex(input.ecosystem) ?? undefined;
      }
      if (!index) {
        throw error;
      }
    }
  }
  const result = await searchRecipes(
    {
      ecosystem: input.ecosystem,
      query: input.query,
      category: input.category,
      tags: input.tags,
      risk: input.risk,
      status: input.status
    },
    { index }
  );
  return { matches: result.matches };
}
