import { analyzeJavaScriptRepo } from "../analyzers/javascript/analyzeJavaScriptRepo.js";
import { generateMigrationPlan } from "../planning/migrationPlanner.js";
import type { MigrationPlanOutput } from "../planning/types.js";
import { RecipeCache } from "../recipes/recipeCache.js";
import { getRecipeEntry, loadRecipeIndex } from "../recipes/recipeIndex.js";
import type { RecipeDocument, RecipeIndexEntry } from "../recipes/recipeTypes.js";
import type { RecipeSource } from "../recipes/recipeSource.js";
import { ERROR_CODES, MigrateMateError, isMigrateMateError } from "../utils/errors.js";
import { handleGetRecipe } from "./getRecipe.js";
import { handleRecommendRecipes } from "./recommendRecipes.js";
import { handleRefreshRecipes } from "./refreshRecipes.js";
import type { GenerateMigrationPlanInput } from "./schemas.js";

export interface GenerateMigrationPlanMarkdownOutput {
  repoPath: string;
  markdown: string;
}

export type GenerateMigrationPlanOutput = MigrationPlanOutput | GenerateMigrationPlanMarkdownOutput;

export interface GenerateMigrationPlanDeps {
  analyze?: typeof analyzeJavaScriptRepo;
  cache?: RecipeCache;
  source?: RecipeSource;
}

function renderPlanMarkdown(plan: MigrationPlanOutput): string {
  const lines: string[] = [`# ${plan.title}`, "", "## Strategy", "", plan.strategy, "", "## Preconditions", ""];
  for (const precondition of plan.preconditions) {
    lines.push(`- ${precondition}`);
  }
  lines.push("", "## Steps", "");
  for (const step of plan.steps) {
    lines.push(`### ${step.order}. ${step.title}`, "");
    lines.push(`- Type: ${step.type}`);
    lines.push(`- Risk: ${step.risk}`);
    if (step.recipeIds.length > 0) {
      lines.push(`- Recipes: ${step.recipeIds.join(", ")}`);
    }
    lines.push("", "**Actions**", "");
    for (const action of step.actions) {
      lines.push(`- ${action}`);
    }
    lines.push("", "**Validation**", "");
    for (const command of step.validation) {
      lines.push(`- \`${command}\``);
    }
    lines.push("", "**Rollback**", "", step.rollback, "");
  }
  return lines.join("\n").trimEnd() + "\n";
}

async function loadIndexWithRefresh(
  ecosystem: "javascript",
  cache: RecipeCache,
  source: RecipeSource | undefined
) {
  try {
    return await loadRecipeIndex(ecosystem, cache);
  } catch (error) {
    if (isMigrateMateError(error) && error.code === ERROR_CODES.RECIPE_INDEX_NOT_FOUND) {
      await handleRefreshRecipes({ ecosystem, force: false }, { cache, source });
      return loadRecipeIndex(ecosystem, cache);
    }
    throw error;
  }
}

/**
 * Generates a migration plan for a repository. Uses selected recipe IDs when
 * provided, otherwise uses recommended recipes. Read-only.
 */
export async function handleGenerateMigrationPlan(
  input: GenerateMigrationPlanInput,
  deps: GenerateMigrationPlanDeps = {}
): Promise<GenerateMigrationPlanOutput> {
  const cache = deps.cache ?? new RecipeCache();
  const analyze = deps.analyze ?? analyzeJavaScriptRepo;
  const ecosystem = input.ecosystem ?? "javascript";
  const analysis = await analyze(input.repoPath);

  let selectedRecipes: RecipeIndexEntry[] | undefined;
  const recipeDocuments: RecipeDocument[] = [];
  let recommendations = [] as Awaited<ReturnType<typeof handleRecommendRecipes>>["recommendations"];

  if (input.recipeIds && input.recipeIds.length > 0) {
    const index = await loadIndexWithRefresh(ecosystem, cache, deps.source);
    selectedRecipes = [];
    for (const recipeId of input.recipeIds) {
      const entry = getRecipeEntry(index, recipeId);
      if (!entry) {
        throw new MigrateMateError(
          ERROR_CODES.RECIPE_NOT_FOUND,
          `Recipe "${recipeId}" was not found in the ${ecosystem} index. Run search_recipes to find valid recipe IDs.`,
          { recipeId, ecosystem }
        );
      }
      selectedRecipes.push(entry);
      const recipe = await handleGetRecipe({ id: recipeId, ecosystem, refresh: false }, { cache, source: deps.source });
      recipeDocuments.push({
        id: recipe.id,
        title: recipe.title,
        frontmatter: recipe.frontmatter,
        content: recipe.content,
        sourceUrl: recipe.sourceUrl,
        cached: recipe.cached
      });
    }
  } else {
    const recommendationResult = await handleRecommendRecipes(
      { repoPath: input.repoPath, ecosystem, refreshRecipes: false, includeDrafts: false },
      { cache, source: deps.source, analyze: async () => analysis }
    );
    recommendations = recommendationResult.recommendations;
  }

  const plan = await generateMigrationPlan({
    analysis,
    recommendations,
    selectedRecipes,
    recipeDocuments,
    target: input.target
  });

  if (input.outputFormat === "markdown") {
    return { repoPath: plan.repoPath, markdown: renderPlanMarkdown(plan) };
  }
  return plan;
}
