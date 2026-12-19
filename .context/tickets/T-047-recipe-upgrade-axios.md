---
id: T-047
title: Create official recipe: upgrade-axios-0-to-1.md
epic: E6
description: |
  Create the axios 0.x to 1.x migration recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Dependencies)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/libraries/upgrade-axios-0-to-1.md created
  - Frontmatter: category "library", risk "medium", source axios "0.x", target axios "1.x"
  - applicability: packageDependencies ["axios"] with versionRange "0.x"
  - Markdown: breaking changes (response format, defaults, TypeScript), Steps, Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

axios 0->1: response.data directly instead of response.data.data, changed defaults, better TypeScript types.