---
id: jest-to-vitest
title: Migrate Jest to Vitest
description: Move Jest unit/integration tests to Vitest incrementally, updating jest.* mock globals, ESM config, and snapshot behavior.
ecosystem: javascript
category: testing
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - javascript
  - jest
  - vitest
  - testing
  - migration
source:
  name: jest
  versionRange: "*"
target:
  name: vitest
  versionRange: "*"
applicability:
  files:
    - package.json
    - jest.config.js
    - jest.config.ts
  packageDevDependencies:
    - jest
  indicators:
    - "jest.config"
    - "jest.fn("
    - "jest.mock("
validation:
  commands:
    - npm test
rollback:
  strategy: Restore jest test script and config while keeping migrated tests untouched or reverted cleanly.
relatedRecipes:
  - webpack-to-vite
  - jest-26-to-29
---

# Migrate Jest to Vitest

## Summary

Vitest provides native ESM/TypeScript support, fast watch mode, and a largely
Jest-compatible API (`describe`, `it`, `expect`, `vi.fn`, `vi.mock`). Verify
executed test counts match the Jest baseline to ensure zero tests are silently
skipped.

## When to Use

- Repository uses `jest` (especially alongside Vite, TypeScript, or ESM).

## Pre-checks

- Record baseline Jest test count and pass/fail report.
- Search for `jest.mock`, `jest.spyOn`, `jest.useFakeTimers`, custom resolvers, and `jest.config.*` transforms.

## Risks

- `vi.mock` hoists to the top of the module in Vitest; factories referencing outer variables can fail unless using `vi.hoisted(...)`.
- Vitest disables global `describe`/`it`/`expect` unless `globals: true` is set or imports come from `vitest`.
- Snapshot formatting differs slightly on edge cases; review snapshot diffs manually instead of blind `-u`.

## Migration Steps

1. Install `vitest`, add `vitest.config.*` mirroring `testEnvironment`, aliases, and setup files, and run a pilot batch alongside Jest.
   - Validation: Pilot tests pass under `npx vitest run`.
   - Exit criteria: Config resolves aliases, TS, and setup files cleanly.
2. Replace `jest.*` calls with `vi.*` (and import `{ describe, it, expect, vi } from "vitest"` if not enabling `globals: true`), checking hoisted `vi.mock` factories.
   - Validation: `npx vitest run` matches or exceeds baseline Jest test count.
   - Exit criteria: Zero failing or silently skipped tests.
3. Switch `package.json` `test` script to `vitest run` and remove `jest` and `ts-jest`/`babel-jest` in a cleanup commit.
   - Validation: `npm test` exits `0` and `npm ls jest` returns empty.
   - Exit criteria: Clean single test runner.

## Validation

- Run `npm test` and compare executed test count with the Jest baseline.
- Review any snapshot diffs explicitly.

## Rollback

Revert the `package.json` test script and cleanup commit back to Jest while
fixing incompatible mock factories.

## Research

- [Vitest Migration Guide — From Jest](https://vitest.dev/guide/migration) - checked 2026-12-30 (official Jest→Vitest differences, mocking, and config guidance)
