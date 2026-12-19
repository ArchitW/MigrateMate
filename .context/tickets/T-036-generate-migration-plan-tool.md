---
id: T-036
title: Implement generate_migration_plan MCP tool
epic: E5
description: |
  Create the generate_migration_plan tool handler.
dependencies: [T-003, T-004, T-029, T-013, T-032, T-035]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 6 (generate_migration_plan)
  - 03-tdd.md §7.6 (Tool: generate_migration_plan)
  - 04-architecture.md §6.1 (MCP Tool Layer), §9.5 (Migration Plan Flow)
status: done
acceptance_criteria:
  - packages/mcp-server/src/tools/generateMigrationPlan.ts: handler function
  - Validates input with Zod schema (repoPath, ecosystem?, recipeIds?, target?, outputFormat?)
  - If recipeIds provided, loads those recipes; otherwise uses recommend_recipes
  - Calls analyzeJavaScriptRepo
  - Calls generateMigrationPlan
  - Returns MigrationPlanOutput (JSON or Markdown)
  - Read-only tool
  - Handles errors from analyzer, recommender, planner
---

## Implementation Notes

Input/Output from 06-recipe-schema-tools.md §5 Tool 6:
- Input: { repoPath, ecosystem?, recipeIds?: string[], target?, outputFormat?: "json"|"markdown" }
- Output: { repoPath, title, overallRisk, strategy, preconditions[], steps[] }

Flow from 04-architecture.md §9.5:
1. Validate input
2. Analyze repo
3. Recommend recipes if recipeIds not provided
4. Plan with safety baseline
5. Order steps
6. Attach validation/rollback
7. Return plan