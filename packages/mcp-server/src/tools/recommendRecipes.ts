import { analyzeJavaScriptRepo } from "../analyzers/javascript/analyzeJavaScriptRepo.js";
import type { JavaScriptRepoAnalysis } from "../analyzers/javascript/types.js";
import { loadRecipeIndex } from "../recipes/recipeIndex.js";
import { matchRecipes } from "../recipes/recipeMatcher.js";
import type { RecipeRecommendation } from "../recipes/recipeMatcherTypes.js";
import { RecipeCache } from "../recipes/recipeCache.js";
import type { RecipeSource } from "../recipes/recipeSource.js";
import { detectMissingSkills } from "../skills/skillGaps.js";
import type { MissingSkill } from "../skills/skillTypes.js";
import { ERROR_CODES, isMigrateMateError } from "../utils/errors.js";
import { handleRefreshRecipes } from "./refreshRecipes.js";
import type { RecommendRecipesInput } from "./schemas.js";

export interface RecommendRecipesOutput {
  repoPath: string;
  recommendations: RecipeRecommendation[];
  missingSkills: MissingSkill[];
}

export interface RecommendRecipesDeps {
  analyze?: typeof analyzeJavaScriptRepo;
  cache?: RecipeCache;
  source?: RecipeSource;
}

/**
 * Analyzes a repository and returns prioritized recipe recommendations. The
 * tool is read-only unless refreshRecipes is true or the recipe index is not
 * cached yet; in those cases it writes only to the recipe cache.
 */
export async function handleRecommendRecipes(
  input: RecommendRecipesInput,
  deps: RecommendRecipesDeps = {}
): Promise<RecommendRecipesOutput> {
  const cache = deps.cache ?? new RecipeCache();
  const analyze = deps.analyze ?? analyzeJavaScriptRepo;
  const analysis: JavaScriptRepoAnalysis = await analyze(input.repoPath);

  if (input.refreshRecipes) {
    await handleRefreshRecipes({ ecosystem: input.ecosystem, force: true }, { cache, source: deps.source });
  }

  let index;
  try {
    index = await loadRecipeIndex(input.ecosystem, cache);
  } catch (error) {
    if (!input.refreshRecipes && isMigrateMateError(error) && error.code === ERROR_CODES.RECIPE_INDEX_NOT_FOUND) {
      await handleRefreshRecipes({ ecosystem: input.ecosystem, force: false }, { cache, source: deps.source });
      index = await loadRecipeIndex(input.ecosystem, cache);
    } else {
      throw error;
    }
  }

  const recommendations = await matchRecipes(analysis, index, input.includeDrafts);
  const missingSkills = detectMissingSkills(analysis, index);
  return { repoPath: analysis.repoPath, recommendations, missingSkills };
}
