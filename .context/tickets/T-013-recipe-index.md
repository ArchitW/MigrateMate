---
id: T-013
title: Implement RecipeIndex loading and validation
epic: E2
description: |
  Create the recipe index loading module that reads cached index, validates against schema, and provides access to recipe entries.
dependencies: [T-007, T-009, T-012]
priority: P0
source:
  - 04-architecture.md §14.3 (Recipe Index), §6.4 (Recipe Management Layer)
  - 03-tdd.md §10.3 (Cache Directory)
  - 06-recipe-schema-tools.md §3 (Recipe Index Format)
status: done
acceptance_criteria:
  - packages/mcp-server/src/recipes/recipeIndex.ts: loadRecipeIndex(ecosystem), getRecipeEntry(id), listRecipes()
  - Reads index.json from cache via RecipeCache
  - Validates against recipe-index.schema.json (using a JSON schema validator like ajv)
  - Returns typed RecipeIndex from recipeTypes.ts
  - getRecipeEntry(id) returns RecipeIndexEntry or null
  - listRecipes() returns all entries for search
  - Handles missing index gracefully (returns actionable error for refresh)
---

## Implementation Notes

RecipeIndex structure from 06-recipe-schema-tools.md §3 and recipeTypes.ts:
- schemaVersion, ecosystem, generatedAt, source, recipes[]
- Each recipe: id, title, description, path, category, risk, status, requiresTests, tags, source, target, applicability