---
id: T-035
title: Implement migration planner (migrationPlanner.ts)
epic: E5
description: |
  Create the migration plan generator that creates safe, ordered migration plans from analysis and recommendations.
dependencies: [T-013, T-018, T-031, T-034]
priority: P0
source:
  - 03-tdd.md §12 (Migration Plan Generation), §12.1-12.4 (Strategy, Ordering, Preconditions, Safety Baseline)
  - 04-architecture.md §16 (Migration Planner Architecture), §16.3 (Planner Strategy)
  - 06-recipe-schema-tools.md §5 Tool 6 (generate_migration_plan)
status: done
acceptance_criteria:
  - packages/mcp-server/src/planning/migrationPlanner.ts
  - generateMigrationPlan(input): Promise<MigrationPlanOutput>
  - Input: PlannerInput { analysis, recommendations, selectedRecipes?, target? }
  - Strategy (from 03-tdd.md §12.1):
    - If tests weak (confidence none/low), insert safety baseline first
    - Runtime migrations before major framework migrations
    - Deprecated library replacement isolated
    - Build tool migrations not combined with runtime unless necessary
    - Module system migrations late-stage
    - Each step includes validation and rollback
  - Safety baseline step (from 03-tdd.md §12.4):
    - Trigger: testing.confidence === "none" || "low"
    - Recipes: add-characterization-tests, known-issues-register, migration-readiness-checklist
    - Actions: identify critical flows, add characterization tests, document known bugs
  - Step ordering by category (from 03-tdd.md §12.2)
  - Default preconditions (from 03-tdd.md §12.3):
    - Create migration branch
    - Confirm app runs locally
    - Run existing tests, record baseline
    - Create/update known issues register
    - Avoid mixing behavior changes with migration
  - Generates validation commands from recipe metadata
  - Generates rollback from recipe metadata
  - Supports outputFormat: "json" | "markdown"
---

## Implementation Notes

Recipe metadata for validation/rollback from 06-recipe-schema-tools.md §2:
- validation.commands: string[]
- rollback.strategy: string

Planner uses recipe applicability and recipe frontmatter for generating actions.