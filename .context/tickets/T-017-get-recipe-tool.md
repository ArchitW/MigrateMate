---
id: T-017
title: Implement get_recipe MCP tool
epic: E2
description: |
  Create the get_recipe tool handler that retrieves full recipe Markdown by ID, using cache or downloading from GitHub.
dependencies: [T-003, T-004, T-011, T-012, T-013]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 4 (get_recipe)
  - 03-tdd.md §7.4 (Tool: get_recipe)
  - 04-architecture.md §6.1 (MCP Tool Layer), §9.3 (Recipe Retrieval Flow), §14.4 (Recipe Markdown Parsing)
status: done
acceptance_criteria:
  - packages/mcp-server/src/tools/getRecipe.ts: handler function
  - Validates input with Zod schema (ecosystem, id, refresh?: false)
  - Loads recipe index to find recipe path by ID
  - If cached and refresh=false: reads local Markdown from cache
  - Otherwise: downloads from GitHub via GitHubRecipeSource, stores in cache
  - Parses frontmatter using gray-matter
  - Returns: { id, title, frontmatter, content, sourceUrl, cached: boolean }
  - If recipe not found in index: returns RECIPE_NOT_FOUND error
  - Only writes to cache directory
---

## Implementation Notes

Input/Output from 06-recipe-schema-tools.md §5 Tool 4:
- Input: { ecosystem: "javascript", id: string, refresh?: false }
- Output: { id, title, frontmatter, content, sourceUrl, cached }

Markdown parsing: use gray-matter package as specified in 04-architecture.md §14.4 and 03-tdd.md §4.4