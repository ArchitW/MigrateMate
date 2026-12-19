---
id: T-046
title: Create official recipe: replace-node-sass-with-sass.md
epic: E6
description: |
  Create the node-sass to sass (Dart Sass) migration recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Dependencies)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/libraries/replace-node-sass-with-sass.md created
  - Frontmatter: category "library", risk "medium", source node-sass "*", target sass "*"
  - applicability: packageDependencies ["node-sass"], packageDevDependencies ["node-sass"]
  - Markdown: Summary, Pre-checks (check for native bindings), Steps (uninstall node-sass, install sass, update imports), Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

node-sass is deprecated, Dart Sass (sass package) is the replacement. Same API mostly, but faster and no native bindings.