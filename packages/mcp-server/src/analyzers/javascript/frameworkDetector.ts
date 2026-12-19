import type { PackageJsonData } from "./packageJsonAnalyzer.js";

export const FRAMEWORK_DEPENDENCIES = {
  express: "express",
  fastify: "fastify",
  koa: "koa",
  nestjs: "@nestjs/core",
  react: "react",
  nextjs: "next",
  vue: "vue",
  angular: "@angular/core",
  svelte: "svelte"
} as const;

/**
 * Detects common JavaScript frameworks from dependencies and devDependencies.
 */
export function detectFrameworks(packageJson: PackageJsonData): string[] {
  const allDependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
  const frameworks: string[] = [];
  for (const [framework, packageName] of Object.entries(FRAMEWORK_DEPENDENCIES)) {
    if (packageName in allDependencies) {
      frameworks.push(framework);
    }
  }
  return frameworks;
}
