---
id: T-049
title: Create official recipe: webpack-4-to-5.md
epic: E6
description: |
  Create the Webpack 4 to 5 migration recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Build Tools)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/build-tools/webpack-4-to-5.md created
  - Frontmatter: category "build-tool", risk "high", source webpack "4.x", target webpack "5.x"
  - applicability: packageDevDependencies ["webpack"], indicators ["webpack.config"]
  - Markdown: breaking changes (Node 10+, removed Node polyfills, changed defaults, terser), Steps, Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

Webpack 5: Node 10+, no automatic Node polyfills, new defaults (terser, cache), module federation, persistent caching.