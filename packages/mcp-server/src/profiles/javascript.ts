import type { ProfileDefinition } from "./types.js";

export const javascriptProfile = {
  id: "javascript",
  label: "JavaScript / Node.js",
  manifests: ["package.json", "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "bun.lock", "bun.lockb"],
  runtimeVersionSources: [
    "package.json engines.node",
    ".nvmrc",
    ".node-version",
    "Dockerfile",
    "GitHub Actions workflows"
  ],
  testRunnerHints: ["jest", "vitest", "mocha", "jasmine", "ava", "cypress", "playwright"],
  buildHints: ["webpack", "vite", "rollup", "babel", "esbuild", "tsup", "npm", "yarn", "pnpm", "bun"],
  ciHints: [".github/workflows", ".gitlab-ci.yml", ".circleci/config.yml", "Jenkinsfile", "bitbucket-pipelines.yml", "azure-pipelines.yml"],
  analyzerRef: "analyzers/javascript/analyzeJavaScriptRepo",
  detectorRefs: [
    "analyzers/javascript/buildToolDetector",
    "analyzers/javascript/ciDetector",
    "analyzers/javascript/dockerDetector",
    "analyzers/javascript/frameworkDetector",
    "analyzers/javascript/languageDetector",
    "analyzers/javascript/packageJsonAnalyzer",
    "analyzers/javascript/packageManagerDetector",
    "analyzers/javascript/riskAnalyzer",
    "analyzers/javascript/runtimeDetector",
    "analyzers/javascript/testDetector",
    "analyzers/generic/manifestDetectors",
    "analyzers/generic/genericDetectors"
  ],
  dependencyExtractorRef: "analyzers/dependencyGraphAnalyzer",
  seamHeuristicRef: "analyzers/seamAnalyzer",
  metricExtractorRef: "analyzers/codeMetrics",
  capabilities: {
    analyzer: "deepAnalyzer",
    dependencyGraph: "supported",
    seamDetection: "supported",
    recipeCoverage: "present"
  }
} as const satisfies ProfileDefinition<"javascript">;
