import path from "node:path";
import { exists, glob } from "../../utils/fs.js";
import type { PackageJsonData } from "./packageJsonAnalyzer.js";

export type DetectedLanguage = "javascript" | "typescript";

/**
 * Detects JavaScript and TypeScript usage from files, tsconfig.json, and
 * dependencies. Returns ["javascript"], ["javascript", "typescript"], or
 * ["typescript"] depending on what is present.
 */
export async function detectLanguages(repoPath: string, packageJson: PackageJsonData): Promise<DetectedLanguage[]> {
  const hasTypeScriptDependency =
    "typescript" in packageJson.dependencies || "typescript" in packageJson.devDependencies;
  const hasTsConfig = await exists(path.join(repoPath, "tsconfig.json"));
  const tsFiles = hasTsConfig || hasTypeScriptDependency ? [] : await glob("**/*.{ts,tsx}", { cwd: repoPath });
  const hasTypeScript = hasTsConfig || hasTypeScriptDependency || tsFiles.length > 0;

  const hasPackageJson = await exists(path.join(repoPath, "package.json"));
  const jsFiles = hasPackageJson ? [] : await glob("**/*.{js,jsx,mjs,cjs}", { cwd: repoPath });
  const hasJavaScript = hasPackageJson || jsFiles.length > 0;

  const languages: DetectedLanguage[] = [];
  if (hasJavaScript) {
    languages.push("javascript");
  }
  if (hasTypeScript) {
    languages.push("typescript");
  }
  return languages;
}
