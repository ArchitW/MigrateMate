---
id: eslint-8-to-9-flat-config
title: Migrate ESLint 8 (.eslintrc) to ESLint 9 Flat Config
description: Upgrade ESLint 8 legacy .eslintrc configs to ESLint 9 eslint.config.* flat config using the official migration tool and plugin checks.
ecosystem: javascript
category: build-tool
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - javascript
  - eslint
  - linting
  - upgrade
source:
  name: eslint
  versionRange: "8.x"
target:
  name: eslint
  versionRange: "9.x"
applicability:
  files:
    - package.json
    - .eslintrc.json
    - .eslintrc.js
    - .eslintrc.yml
  packageDevDependencies:
    - eslint
  indicators:
    - ".eslintrc"
    - "eslint"
validation:
  commands:
    - npx eslint .
rollback:
  strategy: Restore .eslintrc.* and pin eslint back to 8.x until plugin compatibility is resolved.
relatedRecipes:
  - node-20-to-24
  - tslint-to-eslint
---

# Migrate ESLint 8 (`.eslintrc`) to ESLint 9 Flat Config

## Summary

ESLint 9 defaults to flat config (`eslint.config.js`/`mjs`/`cjs`), replaces
`.eslintignore` with `ignores` arrays, and removes several legacy formatter and
rule APIs. Keep the config migration commit separate from lint-rule fixes
(Two-Hats discipline).

## When to Use

- Repository uses `.eslintrc.*`, `.eslintignore`, or `eslint` `8.x`.

## Pre-checks

- Record baseline `npx eslint .` output (warning and error counts).
- Audit ESLint plugins/configs for ESLint 9 compatibility.

## Risks

- Legacy plugins incompatible with ESLint 9 flat config require `FlatCompat` (`@eslint/eslintrc`) or upgrading the plugin.
- Forgetting to migrate `.eslintignore` causes ESLint to scan `dist/` or `node_modules/`.

## Migration Steps

1. Migrate `.eslintrc.*` and `.eslintignore` into `eslint.config.*` using the official ESLint config migrator (`npx @eslint/migrate-config .eslintrc.json`) and verify `ignores`.
   - Validation: `npx eslint .` executes using flat config and matches baseline finding counts.
   - Exit criteria: Flat config produces equivalent lint results.
2. Upgrade `eslint` to `9.x` and compatible plugins in a separate commit, removing `.eslintrc.*` and `.eslintignore`.
   - Validation: `npx eslint .` exits `0`.
   - Exit criteria: CI lint gate runs cleanly on ESLint 9 flat config.

## Validation

- Run `npx eslint .` and compare rule coverage against the ESLint 8 baseline.

## Rollback

Restore `.eslintrc.*` and `.eslintignore` and revert the `eslint` `9.x` bump.

## Research

- [ESLint Configuration Migration Guide](https://eslint.org/docs/latest/use/configure/migration-guide) - checked 2026-12-30 (official `.eslintrc`→flat config guide and `@eslint/migrate-config`)
