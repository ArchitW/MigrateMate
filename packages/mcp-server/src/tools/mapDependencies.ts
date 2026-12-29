import {
  analyzeDependencyGraph,
  generateSystemMapMarkdown,
  type DependencyGraphAnalysis
} from "../analyzers/dependencyGraphAnalyzer.js";
import type { MapDependenciesInput } from "./schemas.js";

export interface MapDependenciesOutput extends DependencyGraphAnalysis {
  markdown: string;
}

/**
 * Builds the internal file dependency map (entrypoints, shared hubs, orphans,
 * circular dependencies) and returns structured graph data plus system-map Markdown.
 */
export async function handleMapDependencies(input: MapDependenciesInput): Promise<MapDependenciesOutput> {
  const graph = await analyzeDependencyGraph(input.repoPath, input.maxEdges);
  return {
    ...graph,
    markdown: generateSystemMapMarkdown(graph)
  };
}
