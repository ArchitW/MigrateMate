import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const packageRoot = path.resolve(scriptDir, "..");
const repoRoot = path.resolve(packageRoot, "../..");
const bundledRoot = path.join(packageRoot, "bundled");

const ASSET_DIRS = ["recipes", "schemas", "templates"];

rmSync(bundledRoot, { recursive: true, force: true });
mkdirSync(bundledRoot, { recursive: true });

for (const dir of ASSET_DIRS) {
  const source = path.join(repoRoot, dir);
  if (!existsSync(source)) {
    throw new Error(`Required asset directory is missing: ${source}`);
  }
  cpSync(source, path.join(bundledRoot, dir), { recursive: true });
}

console.log(`Prepared bundled assets (${ASSET_DIRS.join(", ")}) in ${bundledRoot}`);
