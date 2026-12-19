---
id: T-028
title: Implement risk analyzer (riskAnalyzer.ts)
epic: E3
description: |
  Create the risk analysis module that generates risk indicators based on repository analysis results.
dependencies: [T-018, T-019, T-020, T-021, T-022, T-023, T-024, T-025, T-026, T-027]
priority: P0
source:
  - 03-tdd.md §9.1 (analyzeJavaScriptRepo pseudo-flow), §12 (Risk Categories)
  - 04-architecture.md §13.1 (Analyzer Orchestrator), §13.2 (Detector Pattern)
  - 05-core-design.md §12 (Risk Categories)
  - 02-prd.md FR-012 (Risk Analysis)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/riskAnalyzer.ts
  - analyzeRisks(input): RepositoryRisk[]
  - Input: { packageJson, runtime, testing, ci, docker, dependencies, devDependencies }
  - Risk dimensions from 05-core-design.md §12:
    - testConfidence (none/low -> risk)
    - dependencyAge (old versions -> risk)
    - deprecatedPackages (request, node-sass, etc. -> risk)
    - runtimeAge (Node < 18 -> risk)
    - frameworkAge (old framework versions -> risk)
    - buildComplexity (many build tools -> risk)
    - typescriptStrictness (loose TS config -> risk)
    - ciAvailability (no CI -> risk)
    - dockerAvailability (no Docker -> risk)
    - databaseCoupling (not detected in v0.1)
  - Each risk: { id, title, severity: low|medium|high|critical, evidence: string[] }
  - summarizeRisks(risks, testing): RepositorySummary { overallRisk, testConfidence, migrationReadiness }
  - overallRisk: high if any critical, else medium if any high, else low
  - testConfidence: from testing.confidence
  - migrationReadiness: high if overallRisk low AND testConfidence high, else medium/low
---

## Implementation Notes

Risk dimensions from 05-core-design.md §12 and 03-tdd.md §12.
Deprecated packages: maintain list in recipe applicability, not hardcoded (PRD Q14).
Multiple lockfiles risk from T-020.