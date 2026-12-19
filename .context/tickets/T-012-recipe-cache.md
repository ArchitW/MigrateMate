---
id: T-012
title: Implement RecipeCache class for local cache management
epic: E2
description: |
  Create the local cache implementation for storing recipe index, recipe Markdown files, and cache metadata with TTL support and path safety.
dependencies: [T-009, T-010, T-011]
priority: P0
source:
  - 04-architecture.md §14.2 (Recipe Cache), §18.1 (Cache Storage), §14.5 (Cache Rules), §20.2 (Path traversal mitigation)
  - 03-tdd.md §10.3 (Cache Directory), §10.4 (Cache Metadata), §10.5 (Cache Rules), §10.6 (Path Safety)
  - 06-recipe-schema-tools.md §6 (Local Cache Layout)
status: done
acceptance_criteria:
  - packages/mcp-server/src/recipes/recipeCache.ts: RecipeCache class
  - Cache root: ~/.migratemate/cache/recipes/{ecosystem}/
  - Methods: getIndexPath, readIndex, writeIndex, readRecipe, writeRecipe, readMetadata, writeMetadata
  - Cache metadata: ecosystem, source, cachedAt, ttlHours (default 24)
  - TTL check: cache valid if (now - cachedAt) < ttlHours
  - Path safety: normalize paths, reject '..', ensure resolved path inside cache root
  - Force refresh option bypasses TTL
  - Stale cache fallback: if GitHub fails and cache exists, use stale with warning
  - If GitHub fails and no cache, return actionable error
---

## Implementation Notes

Cache layout from 06-recipe-schema-tools.md §6:
```
~/.migratemate/cache/recipes/javascript/
  index.json
  metadata.json
  runtime/node-12-to-18.md
  libraries/replace-request-with-fetch.md
```

Metadata.json from 03-tdd.md §10.4:
```json
{
  "ecosystem": "javascript",
  "source": { "repo": "...", "branch": "...", "basePath": "..." },
  "cachedAt": "2026-01-01T00:00:00.000Z",
  "ttlHours": 24
}
```