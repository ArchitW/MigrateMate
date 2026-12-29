---
id: sprout-and-wrap-safe-changes
title: Isolate Legacy Additions with Sprout and Wrap Patterns
description: Deliver urgent fixes or features inside legacy code by sprouting tested functions or wrapping existing methods instead of editing tangled blocks inline.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
tags:
  - legacy
  - refactoring
  - testing
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Restore the original inline call site and remove the sprouted or wrapped helper.
relatedRecipes:
  - legacy-seams-and-dependency-breaking
  - two-hats-refactoring-discipline
---

# Isolate Legacy Additions with Sprout and Wrap Patterns

## Summary

Avoid adding new unverified complexity inside long, untested legacy scripts by isolating new behavior in clean, unit-tested helpers.

## When to Use

- Urgent security patches, validation guards, or new behavior inside untested legacy procedures.

## Steps

1. Decide whether new behavior runs as an added sub-step (Sprout Method/Function) or surrounds existing logic (Wrap Method/Function).
2. Write the new function with explicit inputs/outputs and write failing unit tests for it first.
3. Implement minimal clean code until the unit tests pass.
4. Call the tested function or wrapper at one clear boundary inside the legacy script without altering surrounding legacy lines unnecessarily.

## Validation

Confirm new unit tests pass and existing call sites pass baseline syntax and smoke checks.

## Rollback

Remove the single call-site hook into the sprouted or wrapped helper.
