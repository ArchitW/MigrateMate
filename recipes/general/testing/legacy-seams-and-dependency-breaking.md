---
id: legacy-seams-and-dependency-breaking
title: Find Seams and Break Dependencies Before Testing
description: Apply sensing and separation techniques to isolate tightly coupled legacy code under test harnesses safely.
ecosystem: general
category: testing
risk: medium
status: stable
requiresTests: false
tags:
  - testing
  - seams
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
  strategy: Revert extracted wrapper or interface bindings without touching callers outside the isolated seam.
relatedRecipes:
  - test-first-characterization
  - sprout-and-wrap-safe-changes
---

# Find Seams and Break Dependencies Before Testing

## Summary

Resolve the dilemma of needing tests to safely change code while needing small safe changes to put tests in place.

## When to Use

- Modules coupled directly to databases, global state, HTTP superglobals, filesystem writes, or hardcoded concrete instantiations.

## Steps

1. Identify whether you need sensing (observing computed outputs) or separation (running without external databases/network).
2. Locate or introduce a seam where behavior can swap without editing downstream logic (object seam, wrapper helper, parameter seam).
3. Apply conservative dependency-breaking edits before functional changes: Parameterize Method/Constructor, Replace Global Reference with Getter, Extract and Override Call, or Adapt Parameter.
4. Add unit or characterization tests around the isolated seam and verify baseline behavior before refactoring internals.

## Validation

Run characterization tests against the isolated seam without requiring live database or network connections.

## Rollback

Restore the direct dependency binding cleanly if an extracted wrapper causes signature mismatch.
