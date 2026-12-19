---
id: T-005
title: Set up Vitest test configuration and fixture repository structure
epic: E1
description: |
  Configure Vitest for the monorepo and create the test fixture repositories needed for integration testing.
dependencies: [T-001]
priority: P0
source:
  - 03-tdd.md §16.3 (Fixtures), §16.4 (Safety Tests)
  - 04-architecture.md §26.3 (Integration Test Targets), §26.4 (Fixture Repositories)
  - 06-recipe-schema-tools.md §12 (Implementation Order - Step 1)
status: done
acceptance_criteria:
  - Root vitest.config.ts with workspace configuration
  - packages/mcp-server/vitest.config.ts extending root config
  - Test fixtures created in packages/mcp-server/tests/fixtures/:
    - node12-express-no-tests/ (package.json with Node 12, Express, request, no tests)
    - node14-react-jest/ (React, Node 14, Jest)
    - typescript-nextjs/ (TypeScript, Next.js)
    - deprecated-request-package/ (package.json with request dependency)
    - multiple-lockfiles/ (package-lock.json + yarn.lock)
  - Each fixture has package.json and minimal config files for detection
  - Test scripts: `pnpm test`, `pnpm test:unit`, `pnpm test:integration`
  - Coverage reporting configured
---

## Implementation Notes

Fixtures should be real minimal package.json files that exercise different detection paths:
- node12-express-no-tests: tests "no tests" + "old runtime" + "deprecated dep" risk detection
- node14-react-jest: tests React detection, Jest, modern Node
- typescript-nextjs: tests TS detection, Next.js, build tools
- deprecated-request-package: tests request dependency detection
- multiple-lockfiles: tests multiple lockfile detection and risk