---
id: T-034
title: Implement planning types (packages/mcp-server/src/planning/types.ts)
epic: E5
description: |
  Create TypeScript types for migration plan generation including MigrationPlanOutput, MigrationPlanStep, PlannerInput.
dependencies: [T-018, T-031]
priority: P0
source:
  - 03-tdd.md §7.6 (Tool: generate_migration_plan), §12 (Migration Plan Generation)
  - 06-recipe-schema-tools.md §5 Tool 6 (generate_migration_plan)
  - 04-architecture.md §16 (Migration Planner Architecture)
status: done
acceptance_criteria:
  - packages/mcp-server/src/planning/types.ts
  - PlannerInput: { analysis, recommendations, selectedRecipes?, target? }
  - MigrationPlanStep: { order, title, type, risk, recipeIds[], actions[], validation[], rollback }
  - MigrationPlanOutput: { repoPath, title, overallRisk, strategy, preconditions[], steps[] }
  - Step types: "practice" | "testing" | "runtime" | "package-manager" | "build-tools" | "libraries" | "frameworks" | "module-system" | "architecture" | "validation"
  - Risk: "low" | "medium" | "high" | "critical"
---

## Implementation Notes

From 03-tdd.md §7.6 and 06-recipe-schema-tools.md §5 Tool 6 output.
Step ordering from 03-tdd.md §12.2:
1. Practice / readiness
2. Testing baseline
3. Runtime
4. Package manager / dependency hygiene
5. Build tools
6. Libraries
7. Frameworks
8. Module system
9. Architecture
10. Final validation