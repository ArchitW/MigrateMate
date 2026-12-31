import type { ProfileDefinition } from "./types.js";

export const javaProfile = {
  id: "java",
  label: "Java / JVM",
  manifests: ["pom.xml", "build.gradle", "build.gradle.kts", "build.sbt", "project.clj"],
  runtimeVersionSources: ["pom.xml", "build.gradle", ".java-version"],
  testRunnerHints: ["junit", "cucumber", "kotest", "spock", "testng", "mockito"],
  buildHints: ["maven", "gradle", "sbt", "leiningen"],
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
} as const satisfies ProfileDefinition<"java">;
