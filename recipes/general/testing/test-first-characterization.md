---
id: test-first-characterization
title: Test-First Characterization and Regression Guards
description: Establish characterization or contract tests around legacy behavior before changing implementation details.
ecosystem: general
category: testing
risk: medium
status: stable
requiresTests: false
tags:
  - testing
  - characterization
  - legacy
applicability:
  indicators:
    - no-tests-detected
    - low-test-confidence
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Remove temporary characterization harness files if replaced by permanent suite coverage.
relatedRecipes:
  - verification-before-completion
  - systematic-root-cause-debugging
---

# Test-First Characterization and Regression Guards

## Summary

Pin down current observable inputs, outputs, and failure modes before refactoring or migrating untested code.

## When to Use

- Legacy modules with zero or low test coverage.
- Offline environments where live databases or third-party services must be mocked or faked cleanly.

## Steps

1. Identify pure logic, request guards, SQL query builders, and serialization boundaries.
2. Replace live network, filesystem, or database calls with narrow seams or deterministic fakes.
3. Write failing regression tests for target bug fixes and characterization tests for existing behavior.
4. Run the test suite to confirm failures before applying changes and passes immediately after.

## Validation

Confirm newly added tests fail before the fix and pass alongside existing checks afterward.

## Rollback

Keep added characterization tests isolated from production code so they can be adjusted independently.
