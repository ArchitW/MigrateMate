---
id: systematic-root-cause-debugging
title: Systematic Root-Cause Debugging
description: Diagnose defects from observed symptoms back to their true source before writing fixes.
ecosystem: general
category: practice
risk: medium
status: stable
requiresTests: true
tags:
  - debugging
  - root-cause
  - reliability
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff
rollback:
  strategy: Revert ineffective diagnostic changes before applying the confirmed root-cause fix.
relatedRecipes:
  - test-first-characterization
  - observability-and-error-handling
---

# Systematic Root-Cause Debugging

## Summary

Find the exact mechanism causing a failure before changing code, avoiding symptom-only workarounds across callers.

## When to Use

- Any test failure, runtime crash, unexpected output, or repeated bug report.

## Steps

1. Reproduce the failure reliably with minimal inputs and record exact error output.
2. Trace data flow backward from the failing line to the upstream origin of bad state or wrong assumptions.
3. Inspect recent diffs and environment mismatches (runtime version, paths, missing dependencies).
4. Fix the single shared root cause rather than duplicating defensive checks at every call site.
5. Verify with a regression test covering both the failing input and happy path.

## Validation

Run the reproduction case and full test suite after applying the root-cause fix.

## Rollback

Revert the single root-cause patch if unexpected side effects appear.
