---
id: T-037
title: Implement report markdown generators (markdownReport.ts, migrationPlanMarkdown.ts, knownIssuesMarkdown.ts, recommendedRecipesMarkdown.ts)
epic: E5
description: |
  Create the Markdown report generators for the four output files.
dependencies: [T-018, T-031, T-034]
priority: P0
source:
  - 03-tdd.md §13 (Report Generation Design), §13.2-13.5 (Report, Migration Plan, Known Issues, Recommended Recipes Markdown Structure)
  - 04-architecture.md §17 (Reporting Architecture), §17.2-17.3 (Outputs, Writer Safety)
  - 06-recipe-schema-tools.md §5 Tool 7 (generate_report)
status: done
acceptance_criteria:
  - packages/mcp-server/src/reports/markdownReport.ts: generateReportMarkdown(analysis, recommendations, plan) -> string
    - Structure from 03-tdd.md §13.2: Summary, Detected Stack, Package Manager, Runtime, Dependencies, Testing, CI/CD, Docker, Risks, Migration Readiness, Recommended Next Steps
  - packages/mcp-server/src/reports/migrationPlanMarkdown.ts: generateMigrationPlanMarkdown(plan) -> string
    - Structure from 03-tdd.md §13.3: Strategy, Preconditions, Steps with Risk, Actions, Validation, Rollback
  - packages/mcp-server/src/reports/knownIssuesMarkdown.ts: generateKnownIssuesMarkdown() -> string
    - Structure from 03-tdd.md §13.4: Existing Bugs table, Migration Regressions table (template only)
  - packages/mcp-server/src/reports/recommendedRecipesMarkdown.ts: generateRecommendedRecipesMarkdown(recommendations) -> string
    - Structure from 03-tdd.md §13.5: High/Medium/Low Priority sections
  - All generators produce valid Markdown
  - No external dependencies beyond template strings
---

## Implementation Notes

Templates from 03-tdd.md §13.2-13.5.

Report structure example:
```markdown
# MigrateMate Repository Report
## Summary
## Detected Stack
## Package Manager
## Runtime
## Dependencies
## Testing
## CI/CD
## Docker
## Risks
## Migration Readiness
## Recommended Next Steps
```