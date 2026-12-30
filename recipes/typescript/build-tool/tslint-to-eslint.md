---
id: tslint-to-eslint
title: Migrate Deprecated TSLint to typescript-eslint
description: Replace deprecated TSLint with ESLint and typescript-eslint flat config using rule-by-rule mapping and baseline verification.
ecosystem: typescript
category: build-tool
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - typescript
  - eslint
  - tslint
  - linting
  - migration
source:
  name: tslint
  versionRange: "*"
target:
  name: typescript-eslint
  versionRange: "*"
applicability:
  files:
    - tslint.json
    - package.json
  indicators:
    - "tslint"
validation:
  commands:
    - npm test
rollback:
  strategy: Restore tslint.json and package.json lint scripts until ESLint parity is verified.
relatedRecipes:
  - javascript-to-typescript
  - tsconfig-strict-mode
---

# Migrate Deprecated `TSLint` to `typescript-eslint`

## Summary

TSLint was deprecated in 2019 in favor of `ESLint` paired with
`typescript-eslint`. Migrate lint rules cleanly, keep lint fixes separate from
logic edits (Two-Hats discipline), and remove `tslint` and `tslint.json` once
CI runs ESLint.

## When to Use

- Repository still contains `tslint.json` or `tslint` in `package.json`.

## Pre-checks

- Record current `tslint` output and rule list (especially custom rules or Prettier conflicts).
- Check Node.js version compatibility with the latest `eslint` and `typescript-eslint`.

## Risks

- Mixing lint-rule formatting churn with behavioral edits obscures PR diffs.
- Overlapping ESLint formatting rules with Prettier causes oscillating fixes.

## Migration Steps

1. Install `eslint` and `typescript-eslint`, and create `eslint.config.*` mapping active `tslint.json` rules (avoiding rules already handled by TypeScript or Prettier).
   - Validation: `npx eslint .` runs cleanly and reports mapped findings.
   - Exit criteria: ESLint covers active TSLint rule intent.
2. Fix or baseline reported issues in a dedicated lint-only commit.
   - Validation: `npx eslint . && npm test` exits `0`.
   - Exit criteria: Zero lint errors in CI.
3. Update CI/scripts to call `eslint` and remove `tslint`, `tslint.json`, and `tslint-*` plugins.
   - Validation: `npm ls tslint` returns empty; CI lint gate passes.
   - Exit criteria: Zero TSLint artifacts remain.

## Validation

- Run `npx eslint .` and `npm test`.
- Confirm `tslint.json` and `tslint` dependencies are removed.

## Rollback

Restore `tslint.json` and revert the `package.json` lint-script commit.

## Research

- [TSLint Repository (Deprecation Notice)](https://github.com/palantir/tslint) - checked 2026-12-30 (official deprecation pointing to `typescript-eslint`)
- [typescript-eslint Documentation](https://typescript-eslint.io/) - checked 2026-12-30 (official ESLint integration for TypeScript)
