---
id: T-033
title: Implement recommend_recipes MCP tool
epic: E4
description: |
  Create the recommend_recipes tool handler that analyzes a repo and returns prioritized recipe recommendations.
dependencies: [T-003, T-004, T-029, T-013, T-032]
priority: P0
source:
  - 06-recipe-schema-tools.md §5 Tool 5 (recommend_recipes)
  - 03-tdd.md §7.5 (Tool: recommend_recipes)
  - 04-architecture.md §6.1 (MCP Tool Layer), §9.4 (Recommendation Flow)
status: done
acceptance_criteria:
  - packages/mcp-server/src/tools/recommendRecipes.ts: handler function
  - Validates input with Zod schema (repoPath, ecosystem?, refreshRecipes?, includeDrafts?)
  - If refreshRecipes=true, calls refresh_recipes logic first
  - Calls analyzeJavaScriptRepo
  - Loads recipe index (refreshes if needed)
  - Calls matchRecipes
  - Returns: { repoPath, recommendations: RecipeRecommendation[] }
  - Handles errors from analyzer and recipe system
  - Read-only unless refreshRecipes=true (then writes to cache only)
---

## Implementation Notes

Input/Output from 06-recipe-schema-tools.md §5 Tool 5:
- Input: { repoPath, ecosystem?: "javascript", refreshRecipes?: false, includeDrafts?: false }
- Output: { repoPath, recommendations: [{ recipeId, title, priority, confidence, reason, evidence[], risk, requiresTests }] }

Flow from 04-architecture.md §9.4:
1. Validate input
2. Analyze repository
3. Load cached recipes
4. Match applicability
5. Score matches
6. Produce evidence
7. Return recommendations