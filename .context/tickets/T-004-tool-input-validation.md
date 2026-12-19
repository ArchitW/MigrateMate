---
id: T-004
title: Implement Zod input validation schemas for all 7 MCP tools
epic: E1
description: |
  Create Zod validation schemas for each MCP tool's input parameters. Schemas should enforce required fields, enum values, defaults, and reject unexpected fields (additionalProperties: false).
dependencies: [T-003]
priority: P0
source:
  - 04-architecture.md §6.2 (Input Validation Layer), §21.3 (Error Code Categories)
  - 06-recipe-schema-tools.md §5 (MCP Tool Contracts - Input Schemas for all 7 tools)
  - 03-tdd.md §6.2 (Tool Execution Principles), §14.1-14.3 (Error Handling)
status: done
acceptance_criteria:
  - Validation schemas in packages/mcp-server/src/tools/schemas/ or colocated with tools
  - All 7 tools have Zod schemas matching contracts in 06-recipe-schema-tools.md §5
  - analyze_repository: repoPath (required), includeFileTree (default false), maxDepth (default 4)
  - refresh_recipes: ecosystem (enum ["javascript"]), force (default false), source override (optional)
  - search_recipes: ecosystem (required), query, category, tags[], risk, status (all optional)
  - get_recipe: ecosystem (required), id (required), refresh (default false)
  - recommend_recipes: repoPath (required), ecosystem (default javascript), refreshRecipes (default false), includeDrafts (default false)
  - generate_migration_plan: repoPath (required), ecosystem, recipeIds[], target, outputFormat (enum json|markdown, default json)
  - generate_report: repoPath (required), outputPath (default .migratemate), includeRecipes (default true), overwrite (default false)
  - Validation rejects unexpected fields (additionalProperties: false)
  - Invalid input returns structured error with code, message, details
---

## Implementation Notes

Error codes from 04-architecture.md §21.3 and 03-tdd.md §14.2:
- INVALID_REPO_PATH
- UNSUPPORTED_ECOSYSTEM
- RECIPE_INDEX_NOT_FOUND
- RECIPE_NOT_FOUND
- REPORT_PATH_UNSAFE
- REPORT_FILE_EXISTS

Validation should happen in tool handlers before calling domain services.