import type { ProfileDefinition } from "./types.js";

export const phpProfile = {
  id: "php",
  label: "PHP",
  manifests: ["composer.json", "composer.lock"],
  runtimeVersionSources: ["composer.json require.php"],
  testRunnerHints: ["phpunit"],
  buildHints: ["composer"],
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors", "analyzers/generic/manifestDetectors"],
  dependencyExtractorRef: "analyzers/dependencyGraphAnalyzer",
  seamHeuristicRef: "analyzers/seamAnalyzer",
  metricExtractorRef: "analyzers/codeMetrics",
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "supported",
    seamDetection: "supported",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"php">;
