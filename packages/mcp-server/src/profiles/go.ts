import type { ProfileDefinition } from "./types.js";

export const goProfile = {
  id: "go",
  label: "Go",
  manifests: ["go.mod", "go.sum"],
  runtimeVersionSources: ["go.mod go directive"],
  testRunnerHints: ["go test", "testify", "godog"],
  buildHints: ["go"],
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors", "analyzers/generic/manifestDetectors"],
  seamHeuristicRef: "analyzers/seamAnalyzer",
  metricExtractorRef: "analyzers/codeMetrics",
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "none",
    seamDetection: "partial",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"go">;
