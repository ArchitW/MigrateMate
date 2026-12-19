---
id: T-011
title: Implement RecipeSource interface and GitHubRecipeSource class
epic: E2
description: |
  Create the RecipeSource abstraction and GitHub implementation for downloading recipe index and Markdown files from GitHub raw URLs.
dependencies: [T-009, T-010]
priority: P0
source:
  - 04-architecture.md §14.1 (Recipe Source Abstraction), §14.2 (GitHub Recipe Source), §19 (Network Architecture)
  - 03-tdd.md §10.1-10.2 (Recipe Source, GitHub Recipe Source)
  - 06-recipe-schema-tools.md §7 (GitHub Raw URL Strategy)
status: done
acceptance_criteria:
  - packages/mcp-server/src/recipes/recipeSource.ts: exports RecipeSource interface with getIndex(ecosystem) and getRecipe(path)
  - packages/mcp-server/src/recipes/githubRecipeSource.ts: implements RecipeSource
  - Constructor accepts config: { repo, branch, basePath }
  - buildRawGitHubUrl(repo, branch, path) helper function
  - getIndex downloads recipes/{ecosystem}/index.json from GitHub raw URL
  - getRecipe downloads recipe Markdown from GitHub raw URL
  - Uses native fetch (Node 20+)
  - Handles HTTP errors, returns actionable errors
  - No authentication needed for public repos
---

## Implementation Notes

URL pattern from 06-recipe-schema-tools.md §7 and 03-tdd.md §10.2:
- Index: https://raw.githubusercontent.com/{repo}/{branch}/{basePath}/{ecosystem}/index.json
- Recipe: https://raw.githubusercontent.com/{repo}/{branch}/{basePath}/{ecosystem}/{path}

Default source from 04-architecture.md §22.1:
- repo: "migratemate/migratemate", branch: "main", basePath: "recipes"