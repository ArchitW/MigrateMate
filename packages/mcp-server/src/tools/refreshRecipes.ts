import { RecipeCache } from "../recipes/recipeCache.js";
import { DEFAULT_RECIPE_SOURCE, type RecipeSource, type RecipeSourceConfig } from "../recipes/recipeSource.js";
import { GitHubRecipeSource } from "../recipes/githubRecipeSource.js";
import type { Ecosystem } from "../recipes/recipeTypes.js";
import type { RefreshRecipesInput } from "./schemas.js";

export interface RefreshRecipesOutput {
  ecosystem: Ecosystem;
  updated: boolean;
  recipeCount: number;
  cachedAt: string;
  cachePath: string;
  source: RecipeSourceConfig;
  warning?: string;
}

export interface RefreshRecipesDeps {
  cache?: RecipeCache;
  source?: RecipeSource;
  now?: Date | number;
}

/**
 * Downloads the latest recipe index and caches it locally. Force bypasses the
 * cache TTL. When download fails, a stale cached index is returned with a
 * warning. When no cache exists, the error is thrown.
 */
export async function handleRefreshRecipes(
  input: RefreshRecipesInput,
  deps: RefreshRecipesDeps = {}
): Promise<RefreshRecipesOutput> {
  const sourceConfig: RecipeSourceConfig = {
    repo: input.source?.repo ?? DEFAULT_RECIPE_SOURCE.repo,
    branch: input.source?.branch ?? DEFAULT_RECIPE_SOURCE.branch,
    basePath: input.source?.basePath ?? DEFAULT_RECIPE_SOURCE.basePath
  };
  const cache = deps.cache ?? new RecipeCache();
  const source = deps.source ?? new GitHubRecipeSource(sourceConfig);
  const resolution = await cache.resolveIndex(source, input.ecosystem, {
    source: sourceConfig,
    force: input.force,
    now: deps.now
  });
  const metadata = await cache.readMetadata(input.ecosystem);
  const nowMs = deps.now instanceof Date ? deps.now.getTime() : (deps.now ?? Date.now());
  return {
    ecosystem: input.ecosystem,
    updated: resolution.updated,
    recipeCount: resolution.index.recipes.length,
    cachedAt: metadata?.cachedAt ?? new Date(nowMs).toISOString(),
    cachePath: cache.getIndexPath(input.ecosystem),
    source: sourceConfig,
    ...(resolution.warning ? { warning: resolution.warning } : {})
  };
}
