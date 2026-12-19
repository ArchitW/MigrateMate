---
id: T-029
title: Implement analyzeJavaScriptRepo orchestrator
epic: E3
description: |
  Create the main analyzer orchestrator that coordinates all detectors and produces the complete JavaScriptRepoAnalysis.
dependencies: [T-018, T-019, T-020, T-021, T-022, T-023, T-024, T-025, T-026, T-027, T-028]
priority: P0
source:
  - 03-tdd.md §9.1 (analyzeJavaScriptRepo pseudo-flow)
  - 04-architecture.md §13.1 (Analyzer Orchestrator), §6.3 (Repository Analyzer Layer)
  - 06-recipe-schema-tools.md §10 (First Implementation Modules)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/analyzeJavaScriptRepo.ts
  - analyzeJavaScriptRepo(repoPath, options?): Promise<JavaScriptRepoAnalysis>
  - Options: { includeFileTree?: boolean, maxDepth?: number }
  - Coordinates all detectors in sequence:
    1. readPackageJson
    2. detectPackageManager
    3. detectLanguages
    4. detectRuntime
    5. detectFrameworks
    6. detectTests
    7. detectBuildTools
    8. detectCi
    9. detectDocker
    10. analyzeRisks
    11. summarizeRisks
  - Returns complete JavaScriptRepoAnalysis
  - Validates repoPath exists and is directory
  - Throws INVALID_REPO_PATH, PACKAGE_JSON_NOT_FOUND, PACKAGE_JSON_INVALID as appropriate
  - Read-only (no filesystem writes)
  - Performance: skips node_modules, .git, dist, build, coverage, .next, .nuxt, .cache (04-architecture.md §24.3)
---

## Implementation Notes

Pseudo-flow from 03-tdd.md §9.1:
```typescript
export async function analyzeJavaScriptRepo(repoPath: string): Promise<JavaScriptRepoAnalysis> {
  const packageJson = await readPackageJson(repoPath);
  const packageManager = await detectPackageManager(repoPath);
  const languages = await detectLanguages(repoPath, packageJson);
  const runtime = await detectRuntime(repoPath, packageJson);
  const frameworks = detectFrameworks(packageJson);
  const testing = await detectTests(repoPath, packageJson);
  const buildTools = detectBuildTools(packageJson);
  const ci = await detectCi(repoPath);
  const docker = await detectDocker(repoPath);
  const risks = analyzeRisks({ packageJson, runtime, testing, ci, docker });
  const summary = summarizeRisks(risks, testing);
  return { ... };
}
```

File scan exclusions from 04-architecture.md §24.3.