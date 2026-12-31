import type { ProfileDefinition } from "./types.js";

export const dartProfile = {
  id: "dart",
  label: "Dart / Flutter",
  testRunnerHints: ["*_test.dart"],
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors"],
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "none",
    seamDetection: "none",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"dart">;
