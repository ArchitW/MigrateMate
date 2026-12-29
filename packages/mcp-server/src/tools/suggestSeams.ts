import { analyzeSeams, type SeamAnalysisResult } from "../analyzers/seamAnalyzer.js";
import type { SuggestSeamsInput } from "./schemas.js";

/**
 * Finds testability blockers in untested code and suggests concrete seams and
 * characterization test skeletons.
 */
export async function handleSuggestSeams(input: SuggestSeamsInput): Promise<SeamAnalysisResult> {
  return analyzeSeams(input.repoPath, {
    ...(input.targetFiles ? { targetFiles: input.targetFiles } : {}),
    maxFiles: input.maxFiles
  });
}
