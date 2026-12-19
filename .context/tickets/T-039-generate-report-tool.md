---
id: T-039
title: Implement generate_report MCP tool
epic: E5
description: |
  Create the generate_report tool handler that orchestrates analysis, recommendation, planning, and report generation.
dependencies: [T-003, T-004, T-029, T-032, T-035, T-037, T-038]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 7 (generate_report)
  - 03-tdd.md §7.7 (Tool: generate_report)
  - 04-architecture.md §6.1 (MCP Tool Layer), §9.6 (Report Generation Flow)
status: done
acceptance_criteria:
  - packages/mcp-server/src/tools/generateReport.ts: handler function
  - Validates input with Zod schema (repoPath, outputPath?, includeRecipes?, overwrite?)
  - Calls analyzeJavaScriptRepo
  - Calls recommend_recipes (or uses cached recommendations)
  - Calls generateMigrationPlan
  - Generates 4 Markdown files via report generators
  - Writes files via safe report writer
  - Returns: { repoPath, outputPath, files: [{ path, type }] }
  - Types: "report" | "migration-plan" | "known-issues" | "recipes"
  - Respects overwrite flag
  - Only writes under .migratemate
---

## Implementation Notes

Input/Output from 06-recipe-schema-tools.md §5 Tool 7:
- Input: { repoPath, outputPath?: ".migratemate", includeRecipes?: true, overwrite?: false }
- Output: { repoPath, outputPath, files: [{ path, type }] }

Flow from 04-architecture.md §9.6:
1. Validate path and overwrite flag
2. Analyze
3. Recommend
4. Plan
5. Generate Markdown files
6. Safe write under <repoPath>/.migratemate