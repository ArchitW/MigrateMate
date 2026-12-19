---
id: T-030
title: Implement analyze_repository MCP tool
epic: E3
description: |
  Create the analyze_repository tool handler that wraps the analyzer orchestrator.
dependencies: [T-003, T-004, T-029]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 1 (analyze_repository)
  - 03-tdd.md §7.1 (Tool: analyze_repository)
  - 04-architecture.md §6.1 (MCP Tool Layer), §9.1 (Repository Analysis Flow)
status: done
acceptance_criteria:
  - packages/mcp-server/src/tools/analyzeRepository.ts: handler function
  - Validates input with Zod schema (repoPath, includeFileTree?, maxDepth?)
  - Calls analyzeJavaScriptRepo with options
  - Returns full JavaScriptRepoAnalysis matching tool contract
  - Handles errors: INVALID_REPO_PATH, PACKAGE_JSON_NOT_FOUND, PACKAGE_JSON_INVALID, UNSUPPORTED_ECOSYSTEM
  - Read-only tool
---

## Implementation Notes

Input/Output from 06-recipe-schema-tools.md §5 Tool 1:
- Input: { repoPath: string, includeFileTree?: false, maxDepth?: 4 }
- Output: full analysis with repoPath, ecosystem, languages, packageManager, runtime, packageJson, dependencies, devDependencies, frameworks, testing, buildTools, ci, docker, risks, summary

Error codes from 03-tdd.md §14.2 and 04-architecture.md §21.3.