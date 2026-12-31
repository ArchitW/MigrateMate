import type { ProfileDefinition } from "./types.js";

export const rubyProfile = {
  id: "ruby",
  label: "Ruby",
  manifests: ["Gemfile", "Gemfile.lock"],
  runtimeVersionSources: ["Gemfile ruby directive", ".ruby-version"],
  testRunnerHints: ["rspec", "minitest", "capybara"],
  buildHints: ["bundler"],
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
} as const satisfies ProfileDefinition<"ruby">;
