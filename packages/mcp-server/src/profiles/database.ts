import type { ProfileDefinition } from "./types.js";

export const databaseProfile = {
  id: "database",
  label: "Database / SQL",
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors"],
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "none",
    seamDetection: "none",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"database">;
