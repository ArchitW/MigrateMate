---
id: T-050
title: Create official recipe: known-issues-register.md
epic: E6
description: |
  Create the known issues register practice recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §13 (Known Issues Register), §16 (Official Recipes - Practices)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/practices/known-issues-register.md created
  - Frontmatter: category "practice", risk "low", requiresTests: false
  - Markdown: Summary, Purpose, Template (Existing Bugs table, Migration Regressions table), How to Use
  - Template matches 05-core-design.md §13 (lines 680-695)
  - Validates against recipe.schema.json
---

## Implementation Notes

Template from 05-core-design.md §13:
```markdown
## Existing Bugs
| ID | Area | Current Behavior | Expected Behavior | Severity | Migration Action |
|---|---|---|---|---|---|
| BUG-001 | TBD | TBD | TBD | TBD | Preserve until post-migration |

## Migration Regressions
| ID | Step | Behavior Before | Behavior After | Status |
|---|---|---|---|---|
```