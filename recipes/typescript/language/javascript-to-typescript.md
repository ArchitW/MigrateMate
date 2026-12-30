---
id: javascript-to-typescript
title: Migrate JavaScript to TypeScript Incrementally
description: Adopt TypeScript in an existing JavaScript codebase file by file using allowJs, gradual type checking, and leaf-first conversion.
ecosystem: typescript
category: language
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - typescript
  - javascript
  - typing
  - migration
source:
  name: javascript
  versionRange: "*"
target:
  name: typescript
  versionRange: ">=5"
applicability:
  files:
    - package.json
  indicators:
    - ".js"
    - ".jsx"
validation:
  commands:
    - npx tsc --noEmit
    - npm test
rollback:
  strategy: Revert converted files back to .js/.jsx or relax allowJs/tsconfig flags without breaking the build.
relatedRecipes:
  - tsconfig-strict-mode
  - tslint-to-eslint
---

# Migrate JavaScript to TypeScript Incrementally

## Summary

Convert JavaScript repositories to TypeScript **incrementally** rather than
renaming every file at once. Enable `allowJs: true` first so `.js` and `.ts`
files coexist, add `tsc --noEmit` to CI, convert leaf modules and shared data
types first, then tighten `tsconfig.json` via [`tsconfig-strict-mode`](tsconfig-strict-mode.md).

## When to Use

- Existing JavaScript repo lacks static typing and wants incremental TypeScript adoption without freezing feature work.

## Pre-checks

- Confirm tests and build pass on baseline JavaScript.
- Check build tooling (Vite, webpack, esbuild, tsc, Jest/Vitest) for `.ts`/`.tsx` support.

## Risks

- Converting all `.js` files to `.ts` in one PR explodes diff size and stalls code review.
- Turning on `strict: true` immediately drowns teams in unrelated errors.
- Overusing `any` defeats type safety; prefer `unknown` and narrow types explicitly.

## Migration Steps

1. Install `typescript` (and `@types/*` for runtime/dependencies) and add `tsconfig.json` with `allowJs: true`, `noEmit: true` (if bundled separately), and `strict: false` initially.
   - Validation: `npx tsc --noEmit` exits `0`.
   - Exit criteria: TypeScript runs cleanly in CI alongside existing JS.
2. Convert leaf utility and domain-type modules from `.js`/`.jsx` to `.ts`/`.tsx` using `git mv` to preserve history; type exported signatures accurately.
   - Validation: `npx tsc --noEmit && npm test` exits `0`.
   - Exit criteria: Converted modules expose typed interfaces consumed cleanly by JS callers.
3. Require new files to be written in `.ts`/`.tsx` and convert remaining files opportunistically or module by module.
4. Once conversion is mostly complete, tighten compiler options using [`tsconfig-strict-mode`](tsconfig-strict-mode.md).

## Validation

- Run `npx tsc --noEmit`, `npm run build`, and `npm test`.
- Confirm zero new `any` leaks in converted public APIs.

## Rollback

Revert only the failing module's `.js` → `.ts` commit; `allowJs` keeps the rest
of the codebase building.

## Research

- [TypeScript Handbook — Migrating from JavaScript](https://www.typescriptlang.org/docs/handbook/migrating-from-javascript.html) - checked 2026-12-30 (official incremental JS→TS guide)
