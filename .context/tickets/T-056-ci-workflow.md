---
id: T-056
title: Create GitHub Actions CI workflow
epic: E6
description: |
  Create the CI pipeline with install, lint, typecheck, test, build, schema validation, and recipe index validation.
dependencies: [T-001, T-005]
priority: P1
source:
  - 04-architecture.md §27.4 (CI)
  - 03-tdd.md §4.3 (Package Manager - pnpm)
  - 02-prd.md NFR-007 (Open Source Friendliness)
status: todo
acceptance_criteria:
  - .github/workflows/ci.yml created
  - Jobs: install, lint, typecheck, test, build, schema-validation, recipe-index-validation
  - Uses pnpm
  - Runs on push and PR to main
  - Schema validation: validates all recipe Markdown against recipe.schema.json, index.json against recipe-index.schema.json
  - Recipe index validation: checks index.json references valid recipe files
  - Caches node_modules and ~/.migratemate/cache
  - Fails on any lint/typecheck/test failure
---

## Implementation Notes

CI steps from 04-architecture.md §27.4:
- install
- lint
- typecheck
- test
- build
- schema validation
- recipe index validation