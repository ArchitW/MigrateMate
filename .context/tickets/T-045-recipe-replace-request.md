---
id: T-045
title: Create official recipe: replace-request-with-fetch.md
epic: E6
description: |
  Create the deprecated request package replacement recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Dependencies)
  - 06-recipe-schema-tools.md §1 (MigrateMate Recipe Design), §3 (index.json example), §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/libraries/replace-request-with-fetch.md created
  - Frontmatter: id "replace-request-with-fetch", category "library", risk "medium", source request "*", target fetch "native-or-undici"
  - applicability: packageDependencies ["request"], indicators ["require('request')"]
  - Markdown: Summary, When to Use (request is deprecated), Pre-checks, Migration Steps (replace with fetch/undici/axios), Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

Example in 06-recipe-schema-tools.md §1 (lines 14-51) and §3 index.json example.
Migration: request -> native fetch (Node 18+) or undici (Node 16+) or axios.