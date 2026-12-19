---
id: T-018
title: Implement TypeScript types for repository analysis (packages/mcp-server/src/analyzers/javascript/types.ts)
epic: E3
description: |
  Create the TypeScript type definitions for JavaScript repository analysis output, matching the analyze_repository tool contract.
dependencies: [T-002]
priority: P0
source:
  - 03-tdd.md §8.1-8.6 (Repository Risk, JavaScript Repository Analysis, Test Analysis, CI Analysis, Docker Analysis, Repository Summary)
  - 04-architecture.md §6.3 (Repository Analyzer Layer), §13.3 (Analyzer Output)
  - 06-recipe-schema-tools.md §5 Tool 1 (analyze_repository output)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/types.ts created
  - Exports: RepositoryRisk, JavaScriptRepoAnalysis, PackageManager, TestAnalysis, CiAnalysis, DockerAnalysis, RepositorySummary
  - PackageManager = "npm" | "yarn" | "pnpm" | "bun" | "unknown"
  - TestAnalysis.confidence = "none" | "low" | "medium" | "high"
  - RepositorySummary: overallRisk, testConfidence, migrationReadiness (all low|medium|high|critical)
  - JavaScriptRepoAnalysis includes all fields from analyze_repository output contract
  - Types match 03-tdd.md §8.2 exactly
---

## Implementation Notes

Copy from 03-tdd.md §8.1-8.6 (lines 746-832). The output contract in 06-recipe-schema-tools.md §5 Tool 1 has slight differences - use 03-tdd.md as authoritative for types, 06 for tool contract.