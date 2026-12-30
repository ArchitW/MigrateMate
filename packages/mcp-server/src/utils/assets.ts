import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const UTILS_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PACKAGE_ROOT = path.resolve(UTILS_DIR, "../..");
const DEFAULT_REPO_ROOT = path.resolve(UTILS_DIR, "../../../..");

/**
 * Resolves a bundled asset path checking <packageRoot>/bundled/<relativePath>
 * first (installed npm package layout), then <repoRoot>/<relativePath>
 * (local monorepo checkout).
 */
export function resolveAssetPathFromRoots(
  relativePath: string,
  packageRoot: string,
  repoRoot: string
): string {
  const bundledCandidate = path.join(packageRoot, "bundled", relativePath);
  if (existsSync(bundledCandidate)) {
    return bundledCandidate;
  }
  return path.join(repoRoot, relativePath);
}

/**
 * Resolves a MigrateMate bundled asset (recipes, schemas, or templates).
 */
export function resolveAssetPath(relativePath: string): string {
  return resolveAssetPathFromRoots(relativePath, DEFAULT_PACKAGE_ROOT, DEFAULT_REPO_ROOT);
}
