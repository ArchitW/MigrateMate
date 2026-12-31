import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const OWN_PACKAGE_JSON_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../package.json"
);

export interface OwnPackageJson {
  name?: string;
  version?: string;
  engines?: {
    node?: string;
  };
}

let cachedPackageJson: OwnPackageJson | undefined;

/**
 * Reads packages/mcp-server/package.json asynchronously via import.meta.url.
 * Works identically in both repo layout (src/ or dist/) and installed npm layout.
 */
export async function readOwnPackageJson(): Promise<OwnPackageJson> {
  const raw = await readFile(OWN_PACKAGE_JSON_PATH, "utf8");
  return JSON.parse(raw) as OwnPackageJson;
}

/**
 * Reads packages/mcp-server/package.json synchronously (cached per process).
 */
export function readOwnPackageJsonSync(): OwnPackageJson {
  if (!cachedPackageJson) {
    const raw = readFileSync(OWN_PACKAGE_JSON_PATH, "utf8");
    cachedPackageJson = JSON.parse(raw) as OwnPackageJson;
  }
  return cachedPackageJson;
}

/**
 * Returns the single-source server version from packages/mcp-server/package.json.
 * Throws explicitly if package.json is unreadable or lacks a non-empty version.
 */
export function getServerVersion(): string {
  const version = readOwnPackageJsonSync().version;
  if (typeof version !== "string" || version.trim().length === 0) {
    throw new Error(`Missing or invalid "version" field in ${OWN_PACKAGE_JSON_PATH}.`);
  }
  return version;
}
