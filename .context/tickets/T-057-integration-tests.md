---
id: T-057
title: Add integration tests for all 7 MCP tools
epic: E6
description: |
  Create integration tests for all 7 MCP tools using fixture repositories and mocked GitHub fetch.
dependencies: [T-005, T-015, T-016, T-017, T-030, T-033, T-036, T-039]
priority: P0
source:
  - 03-tdd.md §16.2 (Integration Tests), §16.3 (Fixtures)
  - 04-architecture.md §26.3 (Integration Test Targets)
status: done
acceptance_criteria:
  - packages/mcp-server/tests/tools/ for each tool
  - Tests use fixture repos from T-005
  - Mock GitHub fetch for recipe tools (refresh_recipes, get_recipe)
  - analyze_repository: tests against all 5 fixtures, asserts expected detections
  - refresh_recipes: tests successful download, cache write, force refresh, network error with stale cache
  - search_recipes: tests query, category, tags, risk, status filters
  - get_recipe: tests cache hit, cache miss + download, refresh, not found
  - recommend_recipes: tests recommendations for each fixture, checks evidence and priority
  - generate_migration_plan: tests plan structure, safety baseline insertion, step ordering
  - generate_report: tests file creation, overwrite protection, path safety
  - All tests pass with `pnpm test:integration`
---

## Implementation Notes

Fixtures from 03-tdd.md §16.3:
- node12-express-no-tests: Node 12, Express, request, no tests -> high risk, recommends node-12-to-18, replace-request, characterization tests
- node14-react-jest: Node 14, React, Jest -> medium risk, recommends jest-26-to-29, node-14-to-20
- typescript-nextjs: TypeScript, Next.js -> detects TS, Next.js, build tools
- deprecated-request-package: request in deps -> recommends replace-request-with-fetch
- multiple-lockfiles: multiple lockfiles -> risk detected