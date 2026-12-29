import { analyzeBehavioralHistory, type BehavioralAnalysis, type GitRunner } from "../analyzers/gitBehavioralAnalyzer.js";
import type { AnalyzeHotspotsInput } from "./schemas.js";

export interface AnalyzeHotspotsDeps {
  git?: GitRunner;
}

/**
 * Analyzes Git commit history for churn-by-complexity hotspots, temporal change
 * coupling, and author ownership risks.
 */
export async function handleAnalyzeHotspots(
  input: AnalyzeHotspotsInput,
  deps: AnalyzeHotspotsDeps = {}
): Promise<BehavioralAnalysis> {
  return analyzeBehavioralHistory(input.repoPath, {
    maxCommits: input.maxCommits,
    maxResults: input.maxResults,
    ...(deps.git ? { git: deps.git } : {})
  });
}
