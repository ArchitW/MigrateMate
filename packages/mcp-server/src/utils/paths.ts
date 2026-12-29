import { existsSync, lstatSync, readlinkSync, realpathSync } from "node:fs";
import { stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ERROR_CODES, MigrateMateError } from "./errors.js";

const CACHE_DIR_ENV = "MIGRATEMATE_CACHE_DIR";

function resolveRealOrLexical(targetPath: string): string {
  const normalized = path.resolve(targetPath);
  let current = normalized;
  const suffix: string[] = [];

  while (!existsSync(current)) {
    try {
      const linkStats = lstatSync(current);
      if (linkStats.isSymbolicLink()) {
        const linkTarget = readlinkSync(current);
        const resolvedLink = path.resolve(path.dirname(current), linkTarget);
        const realLink = resolveRealOrLexical(resolvedLink);
        return suffix.length > 0 ? path.join(realLink, ...suffix) : realLink;
      }
    } catch {
      // Continue walking up if lstat fails.
    }
    const parent = path.dirname(current);
    if (parent === current) {
      return normalized;
    }
    suffix.unshift(path.basename(current));
    current = parent;
  }

  const realBase = realpathSync(current);
  return suffix.length > 0 ? path.join(realBase, ...suffix) : realBase;
}

/**
 * Expands a leading "~" to the home directory and returns an absolute path.
 */
export function normalizePath(input: string): string {
  const expanded =
    input === "~" || input.startsWith("~/") || input.startsWith("~\\")
      ? path.join(os.homedir(), input.slice(1))
      : input;
  return path.resolve(expanded);
}

/**
 * Returns the absolute cache root. Uses MIGRATEMATE_CACHE_DIR when set,
 * otherwise ~/.migratemate/cache.
 */
export function getCacheRoot(): string {
  const override = process.env[CACHE_DIR_ENV];
  if (override && override.trim().length > 0) {
    return normalizePath(override);
  }
  return path.join(os.homedir(), ".migratemate", "cache");
}

/**
 * Returns true when targetPath resolves to baseDir or a descendant of baseDir.
 * Existing ancestors and symlinks are resolved before comparing.
 */
export function isPathSafe(targetPath: string, baseDir: string): boolean {
  const realBase = resolveRealOrLexical(normalizePath(baseDir));
  const realTarget = resolveRealOrLexical(normalizePath(targetPath));
  const relative = path.relative(realBase, realTarget);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

/**
 * Resolves a repository path and confirms that it is an existing directory.
 * Throws INVALID_REPO_PATH when the path is missing or not a directory.
 */
export async function resolveRepoPath(repoPath: string): Promise<string> {
  if (typeof repoPath !== "string" || repoPath.trim().length === 0) {
    throw new MigrateMateError(ERROR_CODES.INVALID_REPO_PATH, "Repository path is empty.", { repoPath });
  }
  const resolved = normalizePath(repoPath);
  let info;
  try {
    info = await stat(resolved);
  } catch {
    throw new MigrateMateError(ERROR_CODES.INVALID_REPO_PATH, `Repository path does not exist: ${resolved}`, {
      repoPath
    });
  }
  if (!info.isDirectory()) {
    throw new MigrateMateError(ERROR_CODES.INVALID_REPO_PATH, `Repository path is not a directory: ${resolved}`, {
      repoPath
    });
  }
  return resolved;
}

/**
 * Resolves path segments under the cache root. Rejects ".." segments and any
 * result outside the cache root with CACHE_PATH_UNSAFE.
 */
export function resolveCachePath(...segments: string[]): string {
  const root = getCacheRoot();
  const hasParentSegment = segments.some((segment) => segment.split(/[\\/]/).includes(".."));
  const target = path.resolve(root, ...segments);
  if (hasParentSegment || !isPathSafe(target, root)) {
    throw new MigrateMateError(ERROR_CODES.CACHE_PATH_UNSAFE, "Cache path must stay inside the cache directory.", {
      segments,
      cacheRoot: root
    });
  }
  return target;
}

/**
 * Resolves an output path inside the repository. Rejects the repository root
 * itself and any path outside the repository with REPORT_PATH_UNSAFE.
 */
export function resolveOutputPath(repoPath: string, outputPath: string): string {
  const root = normalizePath(repoPath);
  const target = path.resolve(root, outputPath);
  const realRoot = resolveRealOrLexical(root);
  const realTarget = resolveRealOrLexical(target);
  if (realTarget === realRoot || !isPathSafe(target, root)) {
    throw new MigrateMateError(ERROR_CODES.REPORT_PATH_UNSAFE, "Output path must stay inside the repository.", {
      repoPath,
      outputPath
    });
  }
  return target;
}
