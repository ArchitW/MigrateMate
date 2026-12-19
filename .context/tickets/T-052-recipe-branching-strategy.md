---
id: T-052
title: Create official recipe: safe-migration-branching-strategy.md
epic: E6
description: |
  Create the safe migration branching strategy practice recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Practices)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/practices/safe-migration-branching-strategy.md created
  - Frontmatter: category "practice", risk "low", requiresTests: false
  - Markdown: Strategy (migration branch from main, incremental commits, PR per step), Branching model, Merge strategy, Rollback procedure
  - Validates against recipe.schema.json
---

## Implementation Notes

Strategy:
- Create migration branch from main
- Each migration step = one commit (or small group)
- Open PR for review per logical step
- Merge only after validation passes
- Tag pre-migration state for easy rollback
- Keep migration branch updated with main (rebase/merge)