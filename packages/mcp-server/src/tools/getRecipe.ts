import matter from "gray-matter";
import { RecipeCache } from "../recipes/recipeCache.js";
import { getRecipeEntry, loadRecipeIndex } from "../recipes/recipeIndex.js";
import { loadBundledRecipeIndex, loadBundledRecipeMarkdown } from "../recipes/bundledRecipes.js";
import { buildRawGitHubUrl, GitHubRecipeSource } from "../recipes/githubRecipeSource.js";
import type { RecipeSource, RecipeSourceConfig } from "../recipes/recipeSource.js";
import { ERROR_CODES, isMigrateMateError, MigrateMateError } from "../utils/errors.js";
import { handleRefreshRecipes } from "./refreshRecipes.js";
import type { GetRecipeInput } from "./schemas.js";

export interface GetRecipeOutput {
  id: string;
  title: string;
  frontmatter: Record<string, unknown>;
  content: string;
  sourceUrl: string;
  cached: boolean;
}

export interface GetRecipeDeps {
  cache?: RecipeCache;
  source?: RecipeSource;
}

function buildRecipeSourceUrl(sourceConfig: Required<RecipeSourceConfig>, recipePath: string): string {
  const cleanPath = recipePath.replace(/^\/+/, "");
  const fullPath = cleanPath.startsWith(`${sourceConfig.basePath}/`)
    ? cleanPath
    : `${sourceConfig.basePath}/${cleanPath}`;
  return buildRawGitHubUrl(sourceConfig.repo, sourceConfig.branch, fullPath);
}

function parseRecipeMarkdown(markdown: string, fallbackTitle: string): { title: string; frontmatter: Record<string, unknown>; content: string } {
  try {
    const parsed = matter(markdown);
    const frontmatter = parsed.data as Record<string, unknown>;
    const title = typeof frontmatter.title === "string" && frontmatter.title.length > 0 ? frontmatter.title : fallbackTitle;
    return { title, frontmatter, content: parsed.content };
  } catch (error) {
    throw new MigrateMateError(
      ERROR_CODES.RECIPE_DOWNLOAD_FAILED,
      `Recipe Markdown could not be parsed: ${error instanceof Error ? error.message : "unknown error"}.`,
      {}
    );
  }
}

/**
 * Returns a full recipe by ID, using cached Markdown when available and
 * downloading it from the recipe source otherwise.
 */
export async function handleGetRecipe(input: GetRecipeInput, deps: GetRecipeDeps = {}): Promise<GetRecipeOutput> {
  const cache = deps.cache ?? new RecipeCache();
  let index;
  try {
    index = await loadRecipeIndex(input.ecosystem, cache);
  } catch (error) {
    if (isMigrateMateError(error) && error.code === ERROR_CODES.RECIPE_INDEX_NOT_FOUND && (input.refresh || deps.source)) {
      try {
        await handleRefreshRecipes({ ecosystem: input.ecosystem, force: input.refresh }, { cache, source: deps.source });
        index = await loadRecipeIndex(input.ecosystem, cache);
      } catch (refreshError) {
        const bundled = !deps.source ? loadBundledRecipeIndex(input.ecosystem) : null;
        if (!bundled) {
          throw refreshError;
        }
        index = bundled;
      }
    } else if (isMigrateMateError(error) && error.code === ERROR_CODES.RECIPE_INDEX_NOT_FOUND && !deps.source) {
      const bundled = loadBundledRecipeIndex(input.ecosystem);
      if (!bundled) {
        throw error;
      }
      index = bundled;
    } else {
      throw error;
    }
  }
  const entry = getRecipeEntry(index, input.id);
  if (!entry) {
    throw new MigrateMateError(
      ERROR_CODES.RECIPE_NOT_FOUND,
      `Recipe "${input.id}" was not found in the ${input.ecosystem} index. Run search_recipes to find valid recipe IDs.`,
      { id: input.id, ecosystem: input.ecosystem }
    );
  }

  const sourceConfig: Required<RecipeSourceConfig> = {
    repo: index.source.repo,
    branch: index.source.branch,
    basePath: index.source.basePath
  };
  const sourceUrl = buildRecipeSourceUrl(sourceConfig, entry.path);
  const source = deps.source ?? new GitHubRecipeSource(sourceConfig);

  let markdown: string | null = null;
  let cached = false;
  if (!input.refresh) {
    markdown = await cache.readRecipe(input.ecosystem, entry.path);
    cached = markdown !== null;
  }
  if (markdown === null) {
    try {
      markdown = await source.getRecipe(entry.path);
      await cache.writeRecipe(input.ecosystem, entry.path, markdown);
      cached = false;
    } catch (downloadError) {
      const bundledMarkdown = !deps.source ? loadBundledRecipeMarkdown(input.ecosystem, entry.path) : null;
      if (bundledMarkdown === null) {
        throw downloadError;
      }
      markdown = bundledMarkdown;
      cached = false;
    }
  }

  const parsed = parseRecipeMarkdown(markdown, entry.title);
  return {
    id: entry.id,
    title: parsed.title,
    frontmatter: parsed.frontmatter,
    content: parsed.content,
    sourceUrl,
    cached
  };
}
