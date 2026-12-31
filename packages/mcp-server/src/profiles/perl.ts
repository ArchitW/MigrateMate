import type { ProfileDefinition } from "./types.js";

export const perlProfile = {
  id: "perl",
  label: "Perl",
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors"],
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "none",
    seamDetection: "none",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"perl">;
