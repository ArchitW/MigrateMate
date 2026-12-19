import path from "node:path";
import { ERROR_CODES, MigrateMateError } from "../../utils/errors.js";
import { exists, readFile } from "../../utils/fs.js";
import { parseJson } from "../../utils/json.js";
import { resolveRepoPath } from "../../utils/paths.js";

export interface PackageJsonEngines {
  node?: string;
}

export interface PackageJsonData {
  name?: string;
  version?: string;
  private?: boolean;
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
  optionalDependencies: Record<string, string>;
  engines: PackageJsonEngines;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function asStringRecord(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string") {
      result[key] = entry;
    }
  }
  return result;
}

function asEngines(value: unknown): PackageJsonEngines {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const node = asString((value as Record<string, unknown>).node);
  return node === undefined ? {} : { node };
}

/**
 * Reads and parses package.json from a repository. Throws INVALID_REPO_PATH
 * for a missing repository, PACKAGE_JSON_NOT_FOUND when package.json is
 * absent, and PACKAGE_JSON_INVALID when the file is not a valid JSON object.
 */
export async function readPackageJson(repoPath: string): Promise<PackageJsonData> {
  const resolvedRepo = await resolveRepoPath(repoPath);
  const packageJsonPath = path.join(resolvedRepo, "package.json");

  if (!(await exists(packageJsonPath))) {
    throw new MigrateMateError(
      ERROR_CODES.PACKAGE_JSON_NOT_FOUND,
      "No package.json was found at the provided repository path. MigrateMate v0.1 supports JavaScript/TypeScript repositories only.",
      { repoPath: resolvedRepo }
    );
  }

  const text = await readFile(packageJsonPath);
  const parsed = parseJson<unknown>(text, {
    code: ERROR_CODES.PACKAGE_JSON_INVALID,
    message: `package.json at ${packageJsonPath} is not valid JSON. Fix the JSON syntax and try again.`,
    details: { packageJsonPath }
  });

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new MigrateMateError(
      ERROR_CODES.PACKAGE_JSON_INVALID,
      `package.json at ${packageJsonPath} must contain a JSON object.`,
      { packageJsonPath }
    );
  }

  const record = parsed as Record<string, unknown>;
  const name = asString(record.name);
  const version = asString(record.version);
  const isPrivate = typeof record.private === "boolean" ? record.private : undefined;

  return {
    ...(name !== undefined ? { name } : {}),
    ...(version !== undefined ? { version } : {}),
    ...(isPrivate !== undefined ? { private: isPrivate } : {}),
    scripts: asStringRecord(record.scripts),
    dependencies: asStringRecord(record.dependencies),
    devDependencies: asStringRecord(record.devDependencies),
    peerDependencies: asStringRecord(record.peerDependencies),
    optionalDependencies: asStringRecord(record.optionalDependencies),
    engines: asEngines(record.engines)
  };
}
