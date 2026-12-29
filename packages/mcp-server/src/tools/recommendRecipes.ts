import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import type { RepositoryAnalysis } from "../analyzers/types.js";
import type { Ecosystem } from "../ecosystems.js";
import { loadRecipeIndex, createEmptyIndex } from "../recipes/recipeIndex.js";
import { loadBundledRecipeIndex } from "../recipes/bundledRecipes.js";
import { matchRecipes, sortRecommendations } from "../recipes/recipeMatcher.js";
import type { RecipeRecommendation } from "../recipes/recipeMatcherTypes.js";
import { RecipeCache } from "../recipes/recipeCache.js";
import type { RecipeIndex } from "../recipes/recipeTypes.js";
import type { RecipeSource } from "../recipes/recipeSource.js";
import { detectMissingSkills } from "../skills/skillGaps.js";
import type { MissingSkill } from "../skills/skillTypes.js";
import { ERROR_CODES, isMigrateMateError } from "../utils/errors.js";
import { handleRefreshRecipes } from "./refreshRecipes.js";
import type { RecommendRecipesInput } from "./schemas.js";

export interface RecommendRecipesOutput {
  repoPath: string;
  ecosystems: Ecosystem[];
  recommendations: RecipeRecommendation[];
  missingSkills: MissingSkill[];
  warnings?: string[];
}

export interface RecommendRecipesDeps {
  analyze?: typeof analyzeRepository;
  cache?: RecipeCache;
  source?: RecipeSource;
}

/**
 * Analyzes a repository of any language and returns prioritized recipe
 * recommendations from every detected ecosystem index. When an ecosystem has
 * no published index, the result includes a warning instead of failing.
 */
export async function handleRecommendRecipes(
  input: RecommendRecipesInput,
  deps: RecommendRecipesDeps = {}
): Promise<RecommendRecipesOutput> {
  const cache = deps.cache ?? new RecipeCache();
  const analyze = deps.analyze ?? analyzeRepository;
  const analysis: RepositoryAnalysis = await analyze(input.repoPath);

  const ecosystems: Ecosystem[] = input.ecosystem
    ? [input.ecosystem]
    : analysis.ecosystems.length > 0
      ? analysis.ecosystems
      : ["general"];

  const warnings: string[] = [];
  if (input.refreshRecipes) {
    for (const ecosystem of ecosystems) {
      await handleRefreshRecipes({ ecosystem, force: true }, { cache, source: deps.source });
    }
  }

  const indexes: RecipeIndex[] = [];
  for (const ecosystem of ecosystems) {
    let index: RecipeIndex | null = null;
    try {
      index = await loadRecipeIndex(ecosystem, cache);
    } catch (error) {
      if (isMigrateMateError(error) && error.code === ERROR_CODES.RECIPE_INDEX_NOT_FOUND) {
        if (!input.refreshRecipes) {
          try {
            await handleRefreshRecipes({ ecosystem, force: false }, { cache, source: deps.source });
            index = await loadRecipeIndex(ecosystem, cache);
          } catch (refreshError) {
            const bundled = !deps.source ? loadBundledRecipeIndex(ecosystem) : null;
            if (bundled) {
              index = bundled;
            } else {
              warnings.push(
                `No recipe index is available for ${ecosystem}: ${
                  refreshError instanceof Error ? refreshError.message : String(refreshError)
                }`
              );
            }
          }
        }
      } else {
        throw error;
      }
    }
    indexes.push(index ?? createEmptyIndex(ecosystem));
  }

  const recommendations: RecipeRecommendation[] = [];
  for (const index of indexes) {
    recommendations.push(...(await matchRecipes(analysis, index, input.includeDrafts)));
  }
  sortRecommendations(recommendations);

  return {
    repoPath: analysis.repoPath,
    ecosystems,
    recommendations,
    missingSkills: detectMissingSkills(analysis, indexes),
    ...(warnings.length > 0 ? { warnings } : {})
  };
}
