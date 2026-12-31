import type { ProfileDefinition } from "./types.js";

export const typescriptProfile = {
  id: "typescript",
  label: "TypeScript",
  manifests: ["package.json", "tsconfig.json"],
  runtimeVersionSources: ["package.json engines.node", ".nvmrc", ".node-version"],
  testRunnerHints: ["jest", "vitest", "mocha", "playwright", "cypress"],
  buildHints: ["tsc", "webpack", "vite", "esbuild", "tsup"],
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
} as const satisfies ProfileDefinition<"typescript">;
