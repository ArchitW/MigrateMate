---
id: T-042
title: Create official recipe: add-characterization-tests.md
epic: E6
description: |
  Create the characterization tests recipe - one of the most important for safety baseline.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Testing), §17 (Example Recipe - full content)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/testing/add-characterization-tests.md created
  - Frontmatter: id "add-characterization-tests", category "testing", risk "low", requiresTests: false
  - Markdown body from 05-core-design.md §17 (lines 818-868): Summary, Goal, Steps, Good Candidates, Avoid Initially, Validation
  - Validates against recipe.schema.json
---

## Implementation Notes

This is the example recipe in 05-core-design.md §17. Copy the full content exactly.
Risk: low (adding tests doesn't change behavior)
requiresTests: false (this recipe CREATES the baseline tests)