import { analyzeJavaScriptRepo } from "../analyzers/javascript/analyzeJavaScriptRepo.js";
import type { JavaScriptRepoAnalysis } from "../analyzers/javascript/types.js";
import type { AnalyzeRepositoryInput } from "./schemas.js";

export interface AnalyzeRepositoryDeps {
  analyze?: typeof analyzeJavaScriptRepo;
}

/**
 * Analyzes a local JavaScript/TypeScript repository. This tool is read-only.
 */
export async function handleAnalyzeRepository(
  input: AnalyzeRepositoryInput,
  deps: AnalyzeRepositoryDeps = {}
): Promise<JavaScriptRepoAnalysis> {
  const analyze = deps.analyze ?? analyzeJavaScriptRepo;
  return analyze(input.repoPath, {
    includeFileTree: input.includeFileTree,
    maxDepth: input.maxDepth
  });
}
