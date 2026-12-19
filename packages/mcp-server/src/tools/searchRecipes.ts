import { RecipeCache } from "../recipes/recipeCache.js";
import { loadRecipeIndex } from "../recipes/recipeIndex.js";
import { searchRecipes } from "../recipes/recipeSearch.js";
import type { RecipeIndex, RecipeIndexEntry } from "../recipes/recipeTypes.js";
import type { SearchRecipesInput } from "./schemas.js";

export interface SearchRecipesOutput {
  matches: RecipeIndexEntry[];
}

export interface SearchRecipesDeps {
  cache?: RecipeCache;
  index?: RecipeIndex;
}

/**
 * Searches the cached recipe index using the search_recipes contract filters.
 */
export async function handleSearchRecipes(
  input: SearchRecipesInput,
  deps: SearchRecipesDeps = {}
): Promise<SearchRecipesOutput> {
  const cache = deps.cache ?? new RecipeCache();
  const index = deps.index ?? (await loadRecipeIndex(input.ecosystem, cache));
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
