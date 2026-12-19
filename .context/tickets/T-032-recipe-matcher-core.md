---
id: T-032
title: Implement recipe matcher core logic (recipeMatcher.ts)
epic: E4
description: |
  Create the recipe matching engine that scores recipes against repository analysis and generates recommendations with evidence.
dependencies: [T-013, T-018, T-031]
priority: P0
source:
  - 06-recipe-schema-tools.md §8 (Recommendation Matching Logic v0.1), §5 Tool 5
  - 03-tdd.md §11 (Recipe Matching Design), §11.1-11.4 (Inputs, Evidence, Scoring, Sorting)
  - 04-architecture.md §15 (Recommendation Architecture), §15.2 (Matcher Pipeline)
status: done
acceptance_criteria:
  - packages/mcp-server/src/recipes/recipeMatcher.ts
  - matchRecipes(analysis, recipeIndex, includeDrafts): Promise<RecipeRecommendation[]>
  - Matching rules (from 06 §8 and 03 §11.2):
    - dependency match: +50
    - devDependency match: +40
    - runtime/source name match: +30
    - indicator match: +25
    - file match: +10
    - script match: +10
    - tag match: +5
  - Confidence thresholds: score >= 50 -> high, >= 25 -> medium, > 0 -> low
  - Priority rules:
    - high: confidence high AND risk high/critical
    - medium: (confidence high AND risk medium) OR (confidence medium AND risk high)
    - low: all other matches
  - Sorting: priority desc > confidence desc > risk desc > title asc
  - Excludes draft recipes unless includeDrafts=true
  - Excludes deprecated recipes
  - Generates evidence strings for each match
  - Generates reason string summarizing why recipe applies
---

## Implementation Notes

Scoring from 03-tdd.md §11.3:
```
dependency match: +50
devDependency match: +40
runtime/source name match: +30
indicator match: +25
file match: +10
script match: +10
tag match: +5
```

Evidence examples from 03-tdd.md §11.2:
- "Dependency 'request' found in dependencies at version 2.88.2"
- "Node.js 12 detected in Dockerfile"
- "File package.json exists"
- "Indicator 'node:12' found in Dockerfile"
- "Test confidence is none"