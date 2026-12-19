import path from "node:path";
import { exists, readFile } from "../../utils/fs.js";
import { parseJson } from "../../utils/json.js";
import { resolveRepoPath } from "../../utils/paths.js";
import { detectBuildTools } from "./buildToolDetector.js";
import { detectCi } from "./ciDetector.js";
import { detectDocker } from "./dockerDetector.js";
import { detectFrameworks } from "./frameworkDetector.js";
import { detectLanguages } from "./languageDetector.js";
import { detectPackageManagerInfo } from "./packageManagerDetector.js";
import { readPackageJson } from "./packageJsonAnalyzer.js";
import { analyzeRisks, summarizeRisks } from "./riskAnalyzer.js";
import { detectRuntime } from "./runtimeDetector.js";
import { detectTests } from "./testDetector.js";
import type { RepositoryAnalysis, TestAnalysis } from "../types.js";

export interface AnalyzeJavaScriptRepoOptions {
  includeFileTree?: boolean;
  maxDepth?: number;
}

async function readTsconfigStrict(repoPath: string): Promise<{ strict?: boolean } | undefined> {
  const tsconfigPath = path.join(repoPath, "tsconfig.json");
  if (!(await exists(tsconfigPath))) {
    return undefined;
  }
  try {
    const parsed = parseJson<{ compilerOptions?: { strict?: boolean } }>(await readFile(tsconfigPath));
    return { strict: parsed.compilerOptions?.strict === true };
  } catch {
    // A malformed tsconfig.json does not block repository analysis.
    return undefined;
  }
}

/**
 * Runs all repository detectors and returns the complete JavaScript/TypeScript
 * repository analysis. This function is read-only.
 */
export async function analyzeJavaScriptRepo(
  repoPath: string,
  options: AnalyzeJavaScriptRepoOptions = {}
): Promise<RepositoryAnalysis> {
  const resolvedRepoPath = await resolveRepoPath(repoPath);
  const packageJson = await readPackageJson(resolvedRepoPath);
  const packageManagerInfo = await detectPackageManagerInfo(resolvedRepoPath);
  const languages = await detectLanguages(resolvedRepoPath, packageJson);
  const runtime = await detectRuntime(resolvedRepoPath, packageJson);
  const frameworks = detectFrameworks(packageJson);
  const maxDepth = options.maxDepth ?? 4;
  const testing: TestAnalysis = await detectTests(resolvedRepoPath, packageJson, { maxDepth });
  const buildTools = await detectBuildTools(packageJson, resolvedRepoPath);
  const ci = await detectCi(resolvedRepoPath);
  const docker = await detectDocker(resolvedRepoPath);
  const tsconfig = await readTsconfigStrict(resolvedRepoPath);
  const risks = analyzeRisks({
    packageJson,
    runtime,
    testing,
    ci,
    docker,
    dependencies: packageJson.dependencies,
    devDependencies: packageJson.devDependencies,
    lockfiles: packageManagerInfo.lockfiles,
    buildTools,
    ...(tsconfig ? { tsconfig } : {})
  });
  const summary = summarizeRisks(risks, testing);

  const packageJsonSummary: NonNullable<RepositoryAnalysis["packageJson"]> = {
    scripts: packageJson.scripts,
    ...(packageJson.name !== undefined ? { name: packageJson.name } : {}),
    ...(packageJson.version !== undefined ? { version: packageJson.version } : {}),
    ...(packageJson.private !== undefined ? { private: packageJson.private } : {})
  };

  return {
    repoPath: resolvedRepoPath,
    ecosystem: "javascript",
    ecosystems: ["javascript"],
    languages,
    packageManager: packageManagerInfo.packageManager,
    runtime,
    manifests: ["package.json"],
    ...(packageJson.name ? { projectName: packageJson.name } : {}),
    packageJson: packageJsonSummary,
    dependencies: packageJson.dependencies,
    devDependencies: packageJson.devDependencies,
    peerDependencies: packageJson.peerDependencies,
    optionalDependencies: packageJson.optionalDependencies,
    frameworks,
    testing,
    buildTools,
    ci,
    docker,
    risks,
    summary
  };
}
