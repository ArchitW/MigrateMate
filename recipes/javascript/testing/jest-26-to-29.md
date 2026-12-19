---
id: jest-26-to-29
title: Upgrade Jest 26 to Jest 29
description: Upgrade a project from Jest 26 to Jest 29 and update its configuration and companion packages.
ecosystem: javascript
category: testing
risk: medium
status: stable
requiresTests: true
tags:
  - jest
  - testing
  - upgrade
source:
  name: jest
  versionRange: ^26
target:
  name: jest
  versionRange: ^29
applicability:
  files:
    - package.json
    - jest.config.*
  packageDevDependencies:
    - jest
  indicators:
    - jest.config
    - ts-jest
    - babel-jest
validation:
  commands:
    - npm test
rollback:
  strategy: Revert Jest dependency, configuration, and snapshot changes.
relatedRecipes:
  - add-test-coverage-reporting
---

# Upgrade Jest 26 to Jest 29

## Summary

Jest 29 requires Node.js 14 or newer and includes changes to configuration,
snapshot format, fake timers, and companion packages. Upgrade Jest in a
dedicated step so test failures are easy to separate from migration changes.

## When to Use

- `package.json` uses `jest` 26 and the project needs security or tooling updates.
- The project uses `ts-jest` or `babel-jest` with Jest 26.
- The test environment uses `jest-environment-jsdom` or custom environments.

## Pre-checks

- Confirm tests pass on Jest 26 and save the baseline report.
- Check the Node.js version used in local development and CI.
- Find all Jest packages: `jest`, `ts-jest`, `babel-jest`, `jest-environment-jsdom`.
- Review custom transformers, setup files, and snapshot tests.
- Create a migration branch and a known issues register.

## Breaking Changes and Risks

- Jest 29 requires Node.js 14 or newer.
- `jest-environment-jsdom` is a separate package in Jest 28 and newer.
- `ts-jest` must match the Jest major version and its configuration format.
- `babel-jest` must match the installed Babel version.
- Legacy fake timers are removed in Jest 29; tests must use modern fake timers.
- Snapshot format changes can update many snapshot files.
- `testEnvironment` default changed from `jsdom` to `node` in Jest 27.

## Migration Steps

1. Create a migration branch and tag the current state for rollback.
2. Upgrade `jest` to the latest 27 release and fix test failures.
3. Upgrade `jest` to the latest 28 release and install `jest-environment-jsdom`
   when the project uses jsdom.
4. Upgrade `jest` to `^29` and update `ts-jest` or `babel-jest` to matching versions.
5. Update `jest.config` files for changed options such as `testEnvironment`.
6. Replace legacy fake timer usage with modern fake timers.
7. Review and update snapshots with `jest -u` only after checking the diff.
8. Update test scripts, CI cache keys, and coverage configuration.
9. Run the full test suite and record the result.

## Validation

- Run `npm test` and confirm all tests pass.
- Run the coverage command and compare with the baseline.
- Confirm CI uses the same Node.js version as local development.
- Review snapshot diffs for expected changes only.

## Rollback

Revert the commits that change Jest and companion package versions, Jest
configuration files, and snapshot files. Regenerate the lockfile and run the
test suite on Jest 26 to confirm the baseline is restored.
