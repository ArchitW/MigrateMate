import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import type { RepositoryAnalysis } from "../analyzers/types.js";
import type { AnalyzeRepositoryInput } from "./schemas.js";

export interface AnalyzeRepositoryDeps {
  analyze?: typeof analyzeRepository;
}

/**
 * Analyzes a local repository of any language. This tool is read-only.
 */
export async function handleAnalyzeRepository(
  input: AnalyzeRepositoryInput,
  deps: AnalyzeRepositoryDeps = {}
): Promise<RepositoryAnalysis> {
  const analyze = deps.analyze ?? analyzeRepository;
  return analyze(input.repoPath, {
    includeFileTree: input.includeFileTree,
    maxDepth: input.maxDepth
  });
}
