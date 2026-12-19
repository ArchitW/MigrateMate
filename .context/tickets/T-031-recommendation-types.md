---
id: T-031
title: Implement recommendation types (packages/mcp-server/src/recipes/recipeMatcher.ts types)
epic: E4
description: |
  Create TypeScript types for recipe recommendations including RecipeRecommendation and evidence structures.
dependencies: [T-009, T-018]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 5 (recommend_recipes output), §8 (Recommendation Matching Logic)
  - 03-tdd.md §7.5 (Tool: recommend_recipes), §11.3 (Match Scoring)
  - 04-architecture.md §15 (Recommendation Architecture), §15.3 (Evidence Model)
status: done
acceptance_criteria:
  - Add to packages/mcp-server/src/recipes/recipeMatcher.ts or separate types file
  - RecipeRecommendation: { recipeId, title, priority: low|medium|high, confidence: low|medium|high, reason, evidence: string[], risk, requiresTests }
  - Priority: high (runtime outdated, deprecated pkg, high risk + strong evidence), medium (outdated dep/framework, build tool upgrade), low (best practice)
  - Confidence: high (direct dep/version match), medium (file/indicator match), low (tag/query similarity)
  - Evidence format: "dependencies.request: 2.88.2", "Dockerfile: FROM node:12"
---

## Implementation Notes

From 06-recipe-schema-tools.md §5 Tool 5 output and §8 matching logic:
- Priority and confidence are separate dimensions
- Evidence must be explicit and traceable
- Risk and requiresTests from recipe frontmatter