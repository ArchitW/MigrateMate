---
id: add-test-coverage-reporting
title: Add Test Coverage Reporting
description: Configure coverage reporting and thresholds for a JavaScript or TypeScript project.
ecosystem: javascript
category: testing
risk: low
status: stable
requiresTests: true
tags:
  - coverage
  - testing
  - ci
source:
  name: test-coverage
  versionRange: "*"
target:
  name: coverage-reporting
  versionRange: "*"
applicability:
  files:
    - package.json
  scripts:
    - test
  indicators:
    - jest
    - vitest
    - mocha
    - c8
    - nyc
validation:
  commands:
    - npm test
    - npm run test:coverage
rollback:
  strategy: Revert coverage dependency, configuration, and script changes.
relatedRecipes:
  - add-characterization-tests
  - jest-26-to-29
---

# Add Test Coverage Reporting

## Summary

Coverage reporting shows which code paths have tests before and after each
migration step. It gives a measurable baseline for safe incremental changes.

## When to Use

- The project has tests but does not publish coverage results.
- The migration plan includes runtime, framework, or module-system changes.
- The team needs a coverage gate in CI.

## Pre-checks

- Confirm the test suite runs and passes locally.
- Identify the test runner: Jest, Vitest, Mocha, or another tool.
- Check the current test script in `package.json`.
- Agree on a realistic coverage threshold.

## Risks

- High thresholds can fail builds on legacy code with low coverage.
- Coverage tools can add dependencies that need network access in CI.
- Coverage reports can include generated files and lower the score.

## Migration Steps

1. Choose a coverage tool that matches the test runner (`c8`, `nyc`,
   `jest --coverage`, or `vitest --coverage`).
2. Add the coverage tool as a dev dependency when needed.
3. Add a `test:coverage` script to `package.json`.
4. Configure coverage providers, include patterns, and ignore paths.
5. Set initial thresholds at or slightly below the current baseline.
6. Run the coverage command locally and review the report.
7. Add the coverage command to CI.
8. Save the report artifact for each migration branch.
9. Raise thresholds only after new tests are added.

## Validation

- Run `npm test` and confirm existing tests still pass.
- Run `npm run test:coverage` and confirm a report is generated.
- Confirm ignored paths exclude build output and generated files.
- Confirm the CI job fails when coverage is below the threshold.

## Rollback

Revert the coverage dependency, configuration file, and `package.json` script
changes. If a CI gate blocks the migration, remove the coverage job from CI
until the test baseline is stronger.
