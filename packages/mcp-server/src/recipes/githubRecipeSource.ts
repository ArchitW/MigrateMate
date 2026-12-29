import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { parseJson } from "../utils/json.js";
import type { RecipeSource, RecipeSourceConfig } from "./recipeSource.js";
import type { Ecosystem, RecipeIndex } from "./recipeTypes.js";

const GITHUB_REPO_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SAFE_SEGMENT_REGEX = /^(?!-)(?!.*\.\.)(?!.*[?#\s])[A-Za-z0-9._/-]+$/;

/**
 * Builds a raw.githubusercontent.com URL for the given repo, branch, and path.
 * Rejects invalid repo formats, traversal segments, and query/fragment characters.
 */
export function buildRawGitHubUrl(repo: string, branch: string, path: string): string {
  const cleanPath = path.replace(/^\/+/, "");
  if (!GITHUB_REPO_REGEX.test(repo) || !SAFE_SEGMENT_REGEX.test(branch) || !SAFE_SEGMENT_REGEX.test(cleanPath)) {
    throw new MigrateMateError(
      ERROR_CODES.INVALID_INPUT,
      "Recipe source repo, branch, and path must be safe repository identifiers without '..' or query characters.",
      { repo, branch, path }
    );
  }
  return `https://raw.githubusercontent.com/${repo}/${branch}/${cleanPath}`;
}

/**
 * Recipe source backed by public GitHub raw content. Uses native fetch.
 */
export class GitHubRecipeSource implements RecipeSource {
  private readonly config: Required<RecipeSourceConfig>;

  constructor(config: RecipeSourceConfig) {
    this.config = {
      repo: config.repo,
      branch: config.branch || "main",
      basePath: config.basePath || "recipes"
    };
  }

  /**
   * Returns the raw GitHub URL of the index for one ecosystem.
   */
  buildIndexUrl(ecosystem: Ecosystem): string {
    return buildRawGitHubUrl(this.config.repo, this.config.branch, `${this.config.basePath}/${ecosystem}/index.json`);
  }

  /**
   * Returns the raw GitHub URL for a recipe path. Accepts a repository-relative
   * path (as stored in the index) or a path relative to basePath.
   */
  buildRecipeUrl(recipePath: string): string {
    const cleanPath = recipePath.replace(/^\/+/, "");
    const repoRelative = cleanPath.startsWith(`${this.config.basePath}/`)
      ? cleanPath
      : `${this.config.basePath}/${cleanPath}`;
    return buildRawGitHubUrl(this.config.repo, this.config.branch, repoRelative);
  }

  async getIndex(ecosystem: Ecosystem): Promise<RecipeIndex> {
    const url = this.buildIndexUrl(ecosystem);
    const text = await this.fetchText(url);
    return parseJson<RecipeIndex>(text, {
      code: ERROR_CODES.RECIPE_INDEX_INVALID,
      message: `Recipe index at ${url} is not valid JSON. Check the recipe source and try again.`,
      details: { url, ecosystem }
    });
  }

  async getRecipe(path: string): Promise<string> {
    const url = this.buildRecipeUrl(path);
    try {
      return await this.fetchText(url);
    } catch (error) {
      if (error instanceof MigrateMateError && error.code === ERROR_CODES.GITHUB_RAW_FETCH_FAILED) {
        throw new MigrateMateError(
          ERROR_CODES.RECIPE_DOWNLOAD_FAILED,
          `Could not download recipe at ${url}. Check the recipe path in the index.`,
          error.details
        );
      }
      throw error;
    }
  }

  private async fetchText(url: string): Promise<string> {
    let response: Response;
    try {
      response = await fetch(url);
    } catch (error) {
      throw new MigrateMateError(
        ERROR_CODES.NETWORK_REQUEST_FAILED,
        `Network request failed for ${url}. Check your internet connection and try again.`,
        { url, reason: error instanceof Error ? error.message : String(error) }
      );
    }
    if (!response.ok) {
      throw new MigrateMateError(
        ERROR_CODES.GITHUB_RAW_FETCH_FAILED,
        `GitHub raw request failed with HTTP ${response.status} for ${url}. Check the recipe source repo, branch, and path.`,
        { url, status: response.status }
      );
    }
    return response.text();
  }
}
