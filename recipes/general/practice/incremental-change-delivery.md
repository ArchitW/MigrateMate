---
id: incremental-change-delivery
title: Incremental Vertical Slice Delivery
description: Deliver migrations and refactors in small, reversible increments validated after every step.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
tags:
  - incremental
  - workflow
  - migration
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Revert the single isolated slice commit without losing prior validated slices.
relatedRecipes:
  - spec-driven-planning
  - verification-before-completion
---

# Incremental Vertical Slice Delivery

## Summary

Ship one small, testable change at a time instead of mixing refactors, upgrades, and behavior changes in a large batch.

## When to Use

- Legacy modernization, runtime upgrades, or multi-module refactoring.

## Steps

1. Separate behavior preservation, bug fixes, security hardening, and structural refactoring into distinct steps.
2. Keep each slice small enough to review and revert independently.
3. Run syntax, lint, type, and test checks at the end of every slice.
4. Commit or checkpoint each working slice before starting the next change.

## Validation

Confirm checks pass on the working tree after every single slice.

## Rollback

Reset or revert only the most recent uncommitted or committed slice.
