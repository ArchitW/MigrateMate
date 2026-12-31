import type { ProfileDefinition } from "./types.js";

export const dotnetProfile = {
  id: "dotnet",
  label: ".NET (C#, VB, F#)",
  manifests: ["*.csproj", "*.fsproj", "*.vbproj", "Directory.Build.props", "Directory.Packages.props", "packages.lock.json"],
  runtimeVersionSources: ["*.csproj TargetFramework", "Directory.Build.props"],
  testRunnerHints: ["xunit", "nunit", "mstest"],
  buildHints: ["msbuild", "nuget"],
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
} as const satisfies ProfileDefinition<"dotnet">;
