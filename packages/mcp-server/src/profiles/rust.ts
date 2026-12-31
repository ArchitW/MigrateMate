import type { ProfileDefinition } from "./types.js";

export const rustProfile = {
  id: "rust",
  label: "Rust",
  manifests: ["Cargo.toml", "Cargo.lock"],
  runtimeVersionSources: ["Cargo.toml rust-version"],
  testRunnerHints: ["cargo test"],
  buildHints: ["cargo"],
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
} as const satisfies ProfileDefinition<"rust">;
