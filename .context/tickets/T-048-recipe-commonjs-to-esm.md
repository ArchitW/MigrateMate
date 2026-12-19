---
id: T-048
title: Create official recipe: commonjs-to-esm.md
epic: E6
description: |
  Create the CommonJS to ESM migration recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Module System)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/module-system/commonjs-to-esm.md created
  - Frontmatter: category "module-system", risk "high", requiresTests: true
  - applicability: indicators ["require(", "module.exports", "exports."]
  - Markdown: Summary, When to Use, Pre-checks (tests, type: module), Steps (rename .js to .mjs or add "type": "module", convert require to import, handle __dirname, update package.json), Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

High risk because it changes module system. Requires characterization tests first.
Key steps: package.json "type": "module", rename files, convert require/exports, fix __dirname/__filename with import.meta.url.