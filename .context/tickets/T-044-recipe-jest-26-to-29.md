---
id: T-044
title: Create official recipe: jest-26-to-29.md
epic: E6
description: |
  Create the Jest 26 to 29 migration recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Testing)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/testing/jest-26-to-29.md created
  - Frontmatter: category "testing", risk "medium", source jest "^26", target jest "^29"
  - applicability: packageDevDependencies ["jest"]
  - Markdown: breaking changes (ts-jest, babel-jest, test environment), validation, rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

Key Jest 26->29 changes: Node 12+ required, ts-jest config changes, testEnvironment updates, fake timers API changes.