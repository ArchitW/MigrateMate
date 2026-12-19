---
id: T-014
title: Implement recipe search functionality
epic: E2
description: |
  Create the recipe search module that filters cached recipe index by query, category, tags, risk, and status.
dependencies: [T-013]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 3 (search_recipes), §8 (Recommendation Matching Logic)
  - 03-tdd.md §7.3 (Tool: search_recipes)
  - 04-architecture.md §6.4 (Recipe Management Layer)
status: done
acceptance_criteria:
  - packages/mcp-server/src/recipes/recipeSearch.ts: searchRecipes(params)
  - Input: { ecosystem, query?, category?, tags?, risk?, status? }
  - Filters:
    - query: searches id, title, description, category, tags, source.name, target.name
    - category: exact match
    - tags: any tag matches (OR logic)
    - risk: exact match (low|medium|high|critical)
    - status: exact match (draft|stable|deprecated)
  - Returns matches sorted by relevance (query matches first, then category, then title)
  - Output matches search_recipes contract: { matches: RecipeIndexEntry[] }
  - Excludes draft recipes unless includeDrafts=true (handled by caller)
---

## Implementation Notes

Search logic from 03-tdd.md §7.3 and 06-recipe-schema-tools.md §5 Tool 3:
- Simple text search on id, title, description, category, tags, source.name, target.name
- Case-insensitive
- Query tokens split by whitespace, all must match (AND) or any (OR)? - 06 says simple search, use OR for broader matches