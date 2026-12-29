import path from "node:path";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { ensureDir, readFile, writeFile, writeJson } from "../utils/fs.js";
import { parseJson } from "../utils/json.js";
import { warn } from "../utils/logger.js";
import { isPathSafe, resolveCachePath } from "../utils/paths.js";
import type { Ecosystem, RecipeIndex } from "./recipeTypes.js";
import type { RecipeSource, RecipeSourceConfig } from "./recipeSource.js";

export const DEFAULT_CACHE_TTL_HOURS = 24;

export interface RecipeCacheMetadata {
  ecosystem: Ecosystem;
  source: RecipeSourceConfig;
  cachedAt: string;
  ttlHours: number;
}

export interface CacheValidityOptions {
  ttlHours?: number;
  now?: Date | number;
}

export interface IndexResolutionOptions {
  source: RecipeSourceConfig;
  force?: boolean;
  ttlHours?: number;
  now?: Date | number;
}

export interface IndexResolution {
  index: RecipeIndex;
  updated: boolean;
  stale: boolean;
  warning?: string;
}

function isNotFound(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === "ENOENT";
}

function sameSource(a: RecipeSourceConfig | undefined, b: RecipeSourceConfig): boolean {
  if (!a) {
    return false;
  }
  return (
    a.repo === b.repo &&
    (a.branch || "main") === (b.branch || "main") &&
    (a.basePath || "recipes") === (b.basePath || "recipes")
  );
}

/**
 * Local cache for recipe indexes, recipe Markdown, and cache metadata.
 * Files live under ~/.migratemate/cache/recipes/{ecosystem}/.
 */
export class RecipeCache {
  /**
   * Returns the cache directory for one ecosystem.
   */
  getEcosystemDir(ecosystem: Ecosystem): string {
    return resolveCachePath("recipes", ecosystem);
  }

  /**
   * Returns the absolute path of the cached index file.
   */
  getIndexPath(ecosystem: Ecosystem): string {
    return resolveCachePath("recipes", ecosystem, "index.json");
  }

  /**
   * Returns the absolute path of the cached metadata file.
   */
  getMetadataPath(ecosystem: Ecosystem): string {
    return resolveCachePath("recipes", ecosystem, "metadata.json");
  }

  /**
   * Returns the absolute cache path for a recipe path from the index.
   * Accepts paths such as "recipes/javascript/runtime/x.md",
   * "javascript/runtime/x.md", or "runtime/x.md". Rejects traversal.
   */
  getRecipePath(ecosystem: Ecosystem, recipePath: string): string {
    if (path.isAbsolute(recipePath) || /^[a-zA-Z]:[\\/]/.test(recipePath)) {
      throw new MigrateMateError(ERROR_CODES.CACHE_PATH_UNSAFE, "Recipe path must be relative.", { recipePath });
    }
    const normalized = recipePath.replace(/\\/g, "/").replace(/^\/+/, "");
    if (normalized.split("/").includes("..")) {
      throw new MigrateMateError(ERROR_CODES.CACHE_PATH_UNSAFE, "Recipe path must not contain '..'.", { recipePath });
    }
    let relative = normalized;
    for (const prefix of [`recipes/${ecosystem}/`, `${ecosystem}/`]) {
      if (relative.startsWith(prefix)) {
        relative = relative.slice(prefix.length);
        break;
      }
    }
    if (relative.length === 0) {
      throw new MigrateMateError(ERROR_CODES.CACHE_PATH_UNSAFE, "Recipe path is empty.", { recipePath });
    }
    const ecosystemDir = this.getEcosystemDir(ecosystem);
    const target = resolveCachePath("recipes", ecosystem, relative);
    if (!isPathSafe(target, ecosystemDir) || target === ecosystemDir) {
      throw new MigrateMateError(ERROR_CODES.CACHE_PATH_UNSAFE, "Recipe path must stay inside the recipe cache.", {
        recipePath
      });
    }
    return target;
  }

  /**
   * Reads the cached recipe index. Returns null when it is not cached.
   */
  async readIndex(ecosystem: Ecosystem): Promise<RecipeIndex | null> {
    const filePath = this.getIndexPath(ecosystem);
    const text = await this.readTextFile(filePath, "recipe index");
    if (text === null) {
      return null;
    }
    return parseJson<RecipeIndex>(text, {
      code: ERROR_CODES.CACHE_READ_FAILED,
      message: `Cached recipe index at ${filePath} is not valid JSON. Run refresh_recipes to repair the cache.`,
      details: { filePath, ecosystem }
    });
  }

  /**
   * Writes the recipe index to the cache.
   */
  async writeIndex(ecosystem: Ecosystem, index: RecipeIndex): Promise<void> {
    await this.writeJsonFile(this.getIndexPath(ecosystem), index, "recipe index", ecosystem);
  }

  /**
   * Reads a cached recipe Markdown file. Returns null when it is not cached.
   */
  async readRecipe(ecosystem: Ecosystem, recipePath: string): Promise<string | null> {
    const filePath = this.getRecipePath(ecosystem, recipePath);
    return this.readTextFile(filePath, "recipe");
  }

  /**
   * Writes a recipe Markdown file into the cache.
   */
  async writeRecipe(ecosystem: Ecosystem, recipePath: string, content: string): Promise<void> {
    const filePath = this.getRecipePath(ecosystem, recipePath);
    try {
      await ensureDir(path.dirname(filePath));
      await writeFile(filePath, content);
    } catch (error) {
      throw new MigrateMateError(
        ERROR_CODES.CACHE_WRITE_FAILED,
        `Could not write cached recipe to ${filePath}: ${error instanceof Error ? error.message : "unknown error"}`,
        { filePath, ecosystem }
      );
    }
  }

  /**
   * Reads cache metadata. Returns null when it is not cached.
   */
  async readMetadata(ecosystem: Ecosystem): Promise<RecipeCacheMetadata | null> {
    const filePath = this.getMetadataPath(ecosystem);
    const text = await this.readTextFile(filePath, "cache metadata");
    if (text === null) {
      return null;
    }
    return parseJson<RecipeCacheMetadata>(text, {
      code: ERROR_CODES.CACHE_READ_FAILED,
      message: `Cached metadata at ${filePath} is not valid JSON. Run refresh_recipes to repair the cache.`,
      details: { filePath, ecosystem }
    });
  }

  /**
   * Writes cache metadata.
   */
  async writeMetadata(ecosystem: Ecosystem, metadata: RecipeCacheMetadata): Promise<void> {
    await this.writeJsonFile(this.getMetadataPath(ecosystem), metadata, "cache metadata", ecosystem);
  }

  /**
   * Returns true when metadata exists and its age is less than the TTL.
   */
  async isCacheValid(ecosystem: Ecosystem, options: CacheValidityOptions = {}): Promise<boolean> {
    const metadata = await this.readMetadata(ecosystem);
    if (!metadata) {
      return false;
    }
    const cachedAtMs = Date.parse(metadata.cachedAt);
    if (Number.isNaN(cachedAtMs)) {
      return false;
    }
    const ttlHours = options.ttlHours ?? metadata.ttlHours ?? DEFAULT_CACHE_TTL_HOURS;
    if (ttlHours <= 0) {
      return false;
    }
    const nowMs = options.now instanceof Date ? options.now.getTime() : (options.now ?? Date.now());
    const ageHours = (nowMs - cachedAtMs) / 3_600_000;
    return ageHours < ttlHours;
  }

  /**
   * Returns true when the cache must be refreshed. force bypasses the TTL check.
   */
  async shouldRefresh(ecosystem: Ecosystem, force = false, options: CacheValidityOptions = {}): Promise<boolean> {
    if (force) {
      return true;
    }
    return !(await this.isCacheValid(ecosystem, options));
  }

  /**
   * Returns a fresh cached index when possible, otherwise downloads a new one.
   * On download failure, returns the stale cached index with a warning. Throws
   * an actionable error when no cached index exists.
   */
  async resolveIndex(
    source: RecipeSource,
    ecosystem: Ecosystem,
    options: IndexResolutionOptions
  ): Promise<IndexResolution> {
    const metadata = await this.readMetadata(ecosystem);
    const cachedIndex = await this.readIndex(ecosystem);
    const ttlHours = options.ttlHours ?? metadata?.ttlHours ?? DEFAULT_CACHE_TTL_HOURS;

    if (!options.force && cachedIndex && metadata && sameSource(metadata.source, options.source)) {
      const valid = await this.isCacheValid(ecosystem, { ttlHours, now: options.now });
      if (valid) {
        return { index: cachedIndex, updated: false, stale: false };
      }
    }

    try {
      const index = await source.getIndex(ecosystem);
      const nowMs = options.now instanceof Date ? options.now.getTime() : (options.now ?? Date.now());
      const cachedAt = new Date(nowMs).toISOString();
      await this.writeIndex(ecosystem, index);
      await this.writeMetadata(ecosystem, {
        ecosystem,
        source: options.source,
        cachedAt,
        ttlHours
      });
      return { index, updated: true, stale: false };
    } catch (error) {
      if (cachedIndex && metadata && sameSource(metadata.source, options.source)) {
        const message = error instanceof Error ? error.message : "unknown error";
        const warning = `Could not refresh recipe index (${message}). Using cached index from ${metadata.cachedAt}.`;
        warn(warning, { ecosystem });
        return { index: cachedIndex, updated: false, stale: true, warning };
      }
      const code = error instanceof MigrateMateError ? error.code : ERROR_CODES.NETWORK_REQUEST_FAILED;
      const reason = error instanceof Error ? error.message : "unknown error";
      throw new MigrateMateError(
        code,
        `${reason} No cached recipe index exists for ${ecosystem}. Run refresh_recipes again when network access is available.`,
        { ecosystem }
      );
    }
  }

  private async readTextFile(filePath: string, label: string): Promise<string | null> {
    try {
      return await readFile(filePath);
    } catch (error) {
      if (isNotFound(error)) {
        return null;
      }
      throw new MigrateMateError(
        ERROR_CODES.CACHE_READ_FAILED,
        `Could not read cached ${label} at ${filePath}: ${error instanceof Error ? error.message : "unknown error"}`,
        { filePath }
      );
    }
  }

  private async writeJsonFile(filePath: string, value: unknown, label: string, ecosystem: Ecosystem): Promise<void> {
    try {
      await writeJson(filePath, value);
    } catch (error) {
      throw new MigrateMateError(
        ERROR_CODES.CACHE_WRITE_FAILED,
        `Could not write cached ${label} to ${filePath}: ${error instanceof Error ? error.message : "unknown error"}`,
        { filePath, ecosystem }
      );
    }
  }
}
