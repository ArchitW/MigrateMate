import path from "node:path";
import { exists } from "../../utils/fs.js";
import type { PackageManager } from "./types.js";

const LOCKFILE_PRIORITY: Array<{ packageManager: Exclude<PackageManager, "unknown">; files: string[] }> = [
  { packageManager: "pnpm", files: ["pnpm-lock.yaml"] },
  { packageManager: "yarn", files: ["yarn.lock"] },
  { packageManager: "npm", files: ["package-lock.json"] },
  { packageManager: "bun", files: ["bun.lock", "bun.lockb"] }
];

export interface PackageManagerDetection {
  packageManager: PackageManager;
  lockfiles: string[];
  multipleLockfiles: boolean;
}

/**
 * Detects the package manager and the lockfiles present in the repository.
 * Priority for the primary package manager is pnpm > yarn > npm > bun.
 */
export async function detectPackageManagerInfo(repoPath: string): Promise<PackageManagerDetection> {
  const lockfiles: string[] = [];
  let primary: PackageManager = "unknown";

  for (const candidate of LOCKFILE_PRIORITY) {
    for (const file of candidate.files) {
      if (await exists(path.join(repoPath, file))) {
        lockfiles.push(file);
        if (primary === "unknown") {
          primary = candidate.packageManager;
        }
      }
    }
  }

  return {
    packageManager: primary,
    lockfiles,
    multipleLockfiles: lockfiles.length > 1
  };
}

/**
 * Returns the primary package manager for the repository, or "unknown" when no
 * lockfile exists.
 */
export async function detectPackageManager(repoPath: string): Promise<PackageManager> {
  const info = await detectPackageManagerInfo(repoPath);
  return info.packageManager;
}
