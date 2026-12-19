---
id: T-015
title: Implement refresh_recipes MCP tool
epic: E2
description: |
  Create the refresh_recipes tool handler that downloads the latest recipe index from GitHub and caches it locally.
dependencies: [T-003, T-004, T-011, T-012, T-013]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 2 (refresh_recipes)
  - 03-tdd.md §7.2 (Tool: refresh_recipes)
  - 04-architecture.md §6.1 (MCP Tool Layer), §9.2 (Recipe Refresh Flow)
status: done
acceptance_criteria:
  - packages/mcp-server/src/tools/refreshRecipes.ts: handler function
  - Validates input with Zod schema (ecosystem: "javascript", force?: boolean, source?: override)
  - Uses GitHubRecipeSource to download index
  - Uses RecipeCache to write index and metadata
  - Returns: { ecosystem, updated: boolean, recipeCount: number, cachedAt, cachePath, source }
  - If force=true, bypasses TTL and re-downloads
  - If source override provided, uses custom repo/branch/basePath
  - Handles network errors: if cache exists, uses stale with warning; if no cache, returns error
  - Only writes to cache directory (safety)
---

## Implementation Notes

Input/Output from 06-recipe-schema-tools.md §5 Tool 2:
- Input: { ecosystem: "javascript", force?: false, source?: { repo, branch, basePath } }
- Output: { ecosystem, updated, recipeCount, cachedAt, cachePath, source }

Flow from 04-architecture.md §9.2:
1. Receive ecosystem
2. Load source defaults
3. Build GitHub raw URL
4. Fetch index
5. Validate index
6. Write to cache
7. Update metadata