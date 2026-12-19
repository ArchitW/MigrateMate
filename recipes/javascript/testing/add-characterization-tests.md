---
id: add-characterization-tests
title: Add Characterization Tests to Legacy JavaScript Code
description: Capture current behavior of legacy code with characterization tests before migration.
ecosystem: javascript
category: testing
risk: low
status: stable
requiresTests: false
tags:
  - tests
  - legacy
  - characterization
source:
  name: legacy-javascript
  versionRange: "*"
target:
  name: characterization-tests
  versionRange: "*"
applicability:
  files:
    - package.json
  indicators:
    - jest
    - mocha
    - vitest
  scripts:
    - test
validation:
  commands:
    - npm test
rollback:
  strategy: Remove added characterization test files if they block migration work.
relatedRecipes:
  - known-issues-register
  - migration-readiness-checklist
---

# Add Characterization Tests

## Summary

Characterization tests capture the current behavior of legacy code before migration.

## Goal

The goal is not to prove the behavior is correct.
The goal is to preserve known behavior while migration happens.

## Steps

1. Identify critical user flows.
2. Identify pure functions and low-dependency modules.
3. Add tests around current behavior.
4. Mark suspected bugs separately in the known issues register.
5. Do not change behavior during baseline test creation.

## Good Candidates

- Utility functions
- Data transformation functions
- API route handlers
- Authentication flows
- Billing calculations
- Permission checks

## Avoid Initially

- Highly coupled modules
- Modules requiring complex external services
- Flaky integration flows

## Validation

Run the generated tests and confirm they pass against the current code.
