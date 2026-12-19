---
id: T-009
title: Implement TypeScript types for recipes (packages/mcp-server/src/recipes/recipeTypes.ts)
epic: E2
description: |
  Create the TypeScript type definitions for the recipe system matching the JSON schemas. These types will be used throughout the codebase.
dependencies: [T-002]
priority: P0
source:
  - 06-recipe-schema-tools.md §11 (TypeScript Types)
  - 03-tdd.md §8.7 (Recipe Types)
  - 04-architecture.md §6.4 (Recipe Management Layer)
status: done
acceptance_criteria:
  - packages/mcp-server/src/recipes/recipeTypes.ts created
  - Exports: Ecosystem, RecipeRisk, RecipeStatus, RecipeTechnologyRef, RecipeApplicability, RecipeIndexEntry, RecipeIndex, RecipeDocument
  - Types match the JSON schemas exactly
  - Ecosystem = "javascript" (union for future expansion)
  - RecipeRisk = "low" | "medium" | "high" | "critical"
  - RecipeStatus = "draft" | "stable" | "deprecated"
  - RecipeIndex includes schemaVersion, ecosystem, generatedAt, source, recipes[]
  - RecipeDocument includes id, title, frontmatter, content, sourceUrl, cached
---

## Implementation Notes

Copy from 06-recipe-schema-tools.md §11 (lines 1184-1240) or 03-tdd.md §8.7 (lines 835-893). They should match.