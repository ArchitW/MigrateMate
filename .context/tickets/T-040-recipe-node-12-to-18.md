---
id: T-040
title: Create official recipe: node-12-to-18.md
epic: E6
description: |
  Create the Node.js 12 to 18 migration recipe with full frontmatter and Markdown content.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes to Create First - Runtime), §17 (Example Recipe)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
  - 04-architecture.md §7.3 (Recipes Directory)
status: done
acceptance_criteria:
  - recipes/javascript/runtime/node-12-to-18.md created
  - Frontmatter matches recipe.schema.json with all required fields
  - id: "node-12-to-18", title: "Upgrade Node.js 12 to Node.js 18", ecosystem: "javascript", category: "runtime", risk: "high", status: "stable", requiresTests: true
  - source: { name: "node", versionRange: "12.x" }, target: { name: "node", versionRange: "18.x" }
  - applicability: files, indicators for Node 12 detection
  - validation.commands: ["npm test", "npm run build"]
  - rollback.strategy: revert Node version files, lockfile, Docker, CI
  - Markdown body: Summary, When to Use, Pre-checks, Risks, Migration Steps (11 steps), Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

Use example from 05-core-design.md §5 (lines 114-199) and 05-core-design.md §17 (lines 818-868). Path in index.json should match: "recipes/javascript/runtime/node-12-to-18.md"