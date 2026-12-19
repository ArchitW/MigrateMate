---
id: T-016
title: Implement search_recipes MCP tool
epic: E2
description: |
  Create the search_recipes tool handler that searches the cached recipe index.
dependencies: [T-003, T-004, T-014]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 3 (search_recipes)
  - 03-tdd.md §7.3 (Tool: search_recipes)
  - 04-architecture.md §6.1 (MCP Tool Layer)
status: done
acceptance_criteria:
  - packages/mcp-server/src/tools/searchRecipes.ts: handler function
  - Validates input with Zod schema (ecosystem, query?, category?, tags?, risk?, status?)
  - Loads recipe index via recipeIndex.ts
  - Delegates to recipeSearch.ts
  - Returns: { matches: RecipeIndexEntry[] }
  - If no index cached, returns actionable error suggesting refresh_recipes
  - Read-only (no cache writes)
---

## Implementation Notes

Input/Output from 06-recipe-schema-tools.md §5 Tool 3:
- Input: { ecosystem, query?, category?, tags?: string[], risk?, status? }
- Output: { matches: [{ id, title, description, category, risk, status, requiresTests, tags, path }] }