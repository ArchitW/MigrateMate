---
id: T-041
title: Create official recipe: node-14-to-20.md
epic: E6
description: |
  Create the Node.js 14 to 20 migration recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Runtime)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/runtime/node-14-to-20.md created
  - Frontmatter: id "node-14-to-20", category "runtime", risk "high", source node 14.x, target node 20.x
  - applicability: Node 14 indicators
  - Markdown body with Summary, Pre-checks, Risks, Steps, Validation, Rollback
  - Validates against recipe.schema.json
---

## Implementation Notes

Similar structure to node-12-to-18 but for Node 14->20. Key differences: OpenSSL 3, V8 changes, deprecated APIs.