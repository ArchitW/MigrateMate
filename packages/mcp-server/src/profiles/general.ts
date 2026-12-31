import type { ProfileDefinition } from "./types.js";

export const generalProfile = {
  id: "general",
  label: "General (Stack-Agnostic Baselines)",
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors", "analyzers/gitBehavioralAnalyzer"],
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "none",
    seamDetection: "none",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"general">;
