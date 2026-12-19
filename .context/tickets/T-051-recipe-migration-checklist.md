---
id: T-051
title: Create official recipe: migration-readiness-checklist.md
epic: E6
description: |
  Create the migration readiness checklist practice recipe.
dependencies: [T-006, T-008]
priority: P0
source:
  - 05-core-design.md §16 (Official Recipes - Practices)
  - 06-recipe-schema-tools.md §9 (Initial Official Recipes)
status: done
acceptance_criteria:
  - recipes/javascript/practices/migration-readiness-checklist.md created
  - Frontmatter: category "practice", risk "low", requiresTests: false
  - Markdown: Checklist sections (Tests, Dependencies, Runtime, CI/CD, Team, Documentation), Each with checkboxes
  - Validates against recipe.schema.json
---

## Implementation Notes

Checklist items:
- [ ] Tests: baseline exists, coverage > threshold, CI runs tests
- [ ] Dependencies: no deprecated, all compatible with target runtime
- [ ] Runtime: target version supported, Docker image available
- [ ] CI/CD: pipeline exists, can run tests, can deploy
- [ ] Team: migration owner assigned, rollback plan reviewed
- [ ] Documentation: known issues register created, migration plan reviewed