import { RecipeCache } from "./recipeCache.js";
import { loadRecipeIndex } from "./recipeIndex.js";
import type { Ecosystem, RecipeIndex, RecipeIndexEntry, RecipeRisk, RecipeStatus } from "./recipeTypes.js";

export interface SearchRecipesParams {
  ecosystem: Ecosystem;
  query?: string;
  category?: string;
  tags?: string[];
  risk?: RecipeRisk;
  status?: RecipeStatus;
  includeDrafts?: boolean;
}

export interface SearchRecipesOptions {
  index?: RecipeIndex;
  cache?: RecipeCache;
  includeDrafts?: boolean;
}

export interface SearchRecipesResult {
  matches: RecipeIndexEntry[];
}

function searchableFields(recipe: RecipeIndexEntry): Array<{ value: string; weight: number }> {
  return [
    { value: recipe.id, weight: 5 },
    { value: recipe.title, weight: 4 },
    { value: recipe.category, weight: 2 },
    ...recipe.tags.map((tag) => ({ value: tag, weight: 3 })),
    { value: recipe.description, weight: 1 },
    { value: recipe.source?.name ?? "", weight: 2 },
    { value: recipe.target?.name ?? "", weight: 2 }
  ];
}

function queryScore(recipe: RecipeIndexEntry, tokens: string[]): number {
  if (tokens.length === 0) {
    return 0;
  }
  const fields = searchableFields(recipe).map((field) => ({
    value: field.value.toLowerCase(),
    weight: field.weight
  }));
  let score = 0;
  for (const token of tokens) {
    for (const field of fields) {
      if (field.value.includes(token)) {
        score += field.weight;
      }
    }
  }
  return score;
}

function matchesFilters(recipe: RecipeIndexEntry, params: SearchRecipesParams, includeDrafts: boolean): boolean {
  if (!includeDrafts && recipe.status === "draft" && params.status !== "draft") {
    return false;
  }
  if (params.category && recipe.category !== params.category) {
    return false;
  }
  if (params.risk && recipe.risk !== params.risk) {
    return false;
  }
  if (params.status && recipe.status !== params.status) {
    return false;
  }
  if (params.tags && params.tags.length > 0) {
    const tagSet = new Set(recipe.tags.map((tag) => tag.toLowerCase()));
    const hasAnyTag = params.tags.some((tag) => tagSet.has(tag.toLowerCase()));
    if (!hasAnyTag) {
      return false;
    }
  }
  return true;
}

/**
 * Searches recipe entries in a loaded index. Filters by query, category, tags,
 * risk, and status. Draft recipes are excluded unless includeDrafts is true or
 * the status filter explicitly asks for drafts.
 */
export function filterRecipes(index: RecipeIndex, params: SearchRecipesParams): RecipeIndexEntry[] {
  const includeDrafts = params.includeDrafts ?? false;
  const tokens = (params.query ?? "")
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);

  return index.recipes
    .filter((recipe) => matchesFilters(recipe, params, includeDrafts))
    .map((recipe) => ({ recipe, score: queryScore(recipe, tokens) }))
    .filter(({ score }) => tokens.length === 0 || score > 0)
    .sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title))
    .map(({ recipe }) => recipe);
}

/**
 * Loads the cached index when needed and returns recipe matches sorted by
 * relevance.
 */
export async function searchRecipes(
  params: SearchRecipesParams,
  options: SearchRecipesOptions = {}
): Promise<SearchRecipesResult> {
  const index = options.index ?? (await loadRecipeIndex(params.ecosystem, options.cache ?? new RecipeCache()));
  const includeDrafts = params.includeDrafts ?? options.includeDrafts ?? false;
  return { matches: filterRecipes(index, { ...params, includeDrafts }) };
}
