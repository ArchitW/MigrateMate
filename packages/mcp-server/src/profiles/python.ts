import type { ProfileDefinition } from "./types.js";

export const pythonProfile = {
  id: "python",
  label: "Python",
  manifests: ["requirements.txt", "pyproject.toml", "Pipfile", "Pipfile.lock", "setup.py", "poetry.lock", "uv.lock"],
  runtimeVersionSources: ["pyproject.toml requires-python", "pyproject.toml tool.poetry.dependencies.python", ".python-version", "runtime.txt"],
  testRunnerHints: ["pytest", "pytest-cov", "behave"],
  buildHints: ["pip", "poetry", "pipenv", "uv"],
  analyzerRef: "analyzers/generic/analyzeGenericRepo",
  detectorRefs: ["analyzers/generic/genericDetectors", "analyzers/generic/manifestDetectors"],
  dependencyExtractorRef: "analyzers/dependencyGraphAnalyzer",
  seamHeuristicRef: "analyzers/seamAnalyzer",
  metricExtractorRef: "analyzers/codeMetrics",
  capabilities: {
    analyzer: "genericOnly",
    dependencyGraph: "supported",
    seamDetection: "partial",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"python">;
