import type { ProfileDefinition } from "./types.js";

export const swiftProfile = {
  id: "swift",
  label: "Swift / Objective-C",
  testRunnerHints: ["*Tests.swift"],
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors"],
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "none",
    seamDetection: "none",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"swift">;
