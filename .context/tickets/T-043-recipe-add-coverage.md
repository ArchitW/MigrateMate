---
id: T-043
title: Create official recipe: add-test-coverage-reporting.md
epic: E6
description: |
  Create the test coverage reporting recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Testing)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/testing/add-test-coverage-reporting.md created
  - Frontmatter: category "testing", risk "low", requiresTests: true
  - Markdown: Summary, When to Use, Pre-checks, Steps (configure coverage tool, add scripts, set thresholds), Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

Coverage tools: c8, nyc, jest --coverage, vitest --coverage.
Steps: add coverage script, configure thresholds, add to CI.