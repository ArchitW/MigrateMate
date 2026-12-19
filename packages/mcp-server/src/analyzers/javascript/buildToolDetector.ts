import { glob } from "../../utils/fs.js";
import type { PackageJsonData } from "./packageJsonAnalyzer.js";

const BUILD_TOOL_DEPENDENCIES: Array<{ tool: string; packages: string[]; configPattern?: string }> = [
  { tool: "typescript", packages: ["typescript"] },
  { tool: "webpack", packages: ["webpack"], configPattern: "webpack.config.*" },
  { tool: "vite", packages: ["vite"], configPattern: "vite.config.*" },
  { tool: "rollup", packages: ["rollup"], configPattern: "rollup.config.*" },
  { tool: "parcel", packages: ["parcel"] },
  { tool: "babel", packages: ["@babel/core", "babel-cli", "babel"], configPattern: "babel.config.*" },
  { tool: "swc", packages: ["@swc/core", "@swc/cli", "swc"] },
  { tool: "esbuild", packages: ["esbuild"] },
  { tool: "tsup", packages: ["tsup"], configPattern: "tsup.config.*" }
];

/**
 * Detects build tools from dependencies and optional config files in repoPath.
 */
export async function detectBuildTools(packageJson: PackageJsonData, repoPath?: string): Promise<string[]> {
  const allDependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
  const tools: string[] = [];

  for (const candidate of BUILD_TOOL_DEPENDENCIES) {
    let detected = candidate.packages.some((name) => name in allDependencies);
    if (!detected && repoPath && candidate.configPattern) {
      const configFiles = await glob(candidate.configPattern, { cwd: repoPath, maxDepth: 1 });
      detected = configFiles.length > 0;
    }
    if (detected) {
      tools.push(candidate.tool);
    }
  }

  return tools;
}
