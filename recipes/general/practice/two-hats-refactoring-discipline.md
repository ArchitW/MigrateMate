---
id: two-hats-refactoring-discipline
title: Two-Hats Behavior-Preserving Refactoring Discipline
description: Strictly separate structural refactoring from behavior changes using small reversible steps and continuous verification.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
tags:
  - refactoring
  - workflow
  - quality
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Revert immediately to the last green checkpoint if a small refactoring step fails tests.
relatedRecipes:
  - incremental-change-delivery
  - senior-code-review
---

# Two-Hats Behavior-Preserving Refactoring Discipline

## Summary

Wear only one engineering hat at a time: either restructure existing code without changing observable behavior, or add/fix behavior without unrelated refactoring.

## When to Use

- Any codebase restructuring, duplication removal, or cleanup alongside active bug fixes or migrations.

## Steps

1. Confirm baseline tests or verification checks are green before wearing the refactoring hat.
2. Make one small structural transformation at a time (Extract Function, Rename Variable, Encapsulate Record, Guard Clause).
3. Re-run tests after each small step; if checks break, undo immediately instead of debugging entangled changes.
4. Inspect diff scope before committing to verify structural edits and functional edits remain in separate checkpoints.

## Validation

Run automated checks after every small refactoring step and verify code metrics did not regress.

## Rollback

Undo the current micro-step cleanly back to the last green commit.
