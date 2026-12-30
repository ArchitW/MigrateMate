---
id: tsconfig-strict-mode
title: Enable TypeScript strict Mode Incrementally
description: Turn on strictNullChecks, noImplicitAny, and remaining strict TypeScript compiler flags one flag at a time without stalling delivery.
ecosystem: typescript
category: language
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - typescript
  - tsconfig
  - strict
  - quality
source:
  name: tsconfig-loose
  versionRange: "*"
target:
  name: tsconfig-strict
  versionRange: "*"
applicability:
  files:
    - tsconfig.json
  indicators:
    - '"strict": false'
    - '"noImplicitAny": false'
    - '"strictNullChecks": false'
validation:
  commands:
    - npx tsc --noEmit
    - npm test
rollback:
  strategy: Revert the single newly enabled compiler flag commit without undoing prior flags.
relatedRecipes:
  - javascript-to-typescript
  - tslint-to-eslint
---

# Enable TypeScript `strict` Mode Incrementally

## Summary

Enabling `"strict": true` all at once in a large TypeScript codebase creates
hundreds of noisy errors. Enable the individual flags inside `strict` **one PR
at a time** (`noImplicitThis` → `alwaysStrict` → `strictBindCallApply` →
`noImplicitAny` → `strictNullChecks` → `strictFunctionTypes` →
`strictPropertyInitialization`), then replace the individual flags with
`"strict": true`.

## When to Use

- `tsconfig.json` omits `strict: true` or disables `strictNullChecks` / `noImplicitAny`.

## Pre-checks

- Confirm `npx tsc --noEmit` currently exits `0` with existing settings.
- Record current error counts per candidate flag (`npx tsc --noEmit --strictNullChecks`).

## Risks

- Fixing `strictNullChecks` errors with blind `!` non-null assertions hides real runtime `TypeError` bugs; prefer real guards.
- Enabling multiple strict flags in one PR hides which fix altered behavior.

## Migration Steps

1. Start with low-noise flags (`noImplicitThis`, `alwaysStrict`, `strictBindCallApply`), fixing reported errors without changing runtime behavior.
   - Validation: `npx tsc --noEmit && npm test` exits `0`.
   - Exit criteria: First flags committed and green in CI.
2. Enable `noImplicitAny` and replace implicit `any` with real domain types (or `unknown` with narrowing).
   - Validation: `npx tsc --noEmit && npm test` exits `0`.
   - Exit criteria: Zero implicit `any` errors remain.
3. Enable `strictNullChecks`, replacing unsafe assumptions with explicit null/undefined checks (avoid blind `!` assertions).
   - Validation: `npx tsc --noEmit && npm test` exits `0`.
   - Exit criteria: Real null-handling tests cover fixed branches.
4. Enable `strictFunctionTypes` and `strictPropertyInitialization`, then collapse all individual flags to `"strict": true`.
   - Validation: `npx tsc --noEmit && npm test` exits `0`.
   - Exit criteria: `tsconfig.json` has `"strict": true`.

## Validation

- Run `npx tsc --noEmit`, `npm run build`, and `npm test`.
- Review diff for unjustified `!` or `as any` suppressions.

## Rollback

Revert only the most recent flag-enable commit while keeping earlier flags on.

## Research

- [TypeScript TSConfig Reference — `strict`](https://www.typescriptlang.org/tsconfig/#strict) - checked 2026-12-30 (official list of compiler flags included in `strict`)
