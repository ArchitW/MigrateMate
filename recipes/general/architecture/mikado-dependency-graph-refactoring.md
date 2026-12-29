---
id: mikado-dependency-graph-refactoring
title: Dependency-Driven Incremental Refactoring Graph
description: Map prerequisite code changes as a tree of small leaf-first tasks instead of forcing sweeping big-bang edits across broken builds.
ecosystem: general
category: architecture
risk: medium
status: stable
requiresTests: true
tags:
  - refactoring
  - architecture
  - incremental
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git status -s
rollback:
  strategy: Revert any failed exploratory experiment cleanly and resolve leaf prerequisites first.
relatedRecipes:
  - two-hats-refactoring-discipline
  - legacy-deprecation-and-migration
---

# Dependency-Driven Incremental Refactoring Graph

## Summary

Tackle deeply interconnected legacy refactors safely by uncovering prerequisites empirically, reverting broken attempts, and executing from leaf nodes inward.

## When to Use

- Structural changes that trigger cascading compile, type, or test failures across many modules.

## Steps

1. Attempt the naive target refactor on a clean working tree and record every immediate compiler, type, or dependency failure as child prerequisite nodes.
2. Revert the working tree to its last passing state without keeping half-broken edits.
3. Pick an unblocked leaf prerequisite node with zero unmet dependencies and complete it in one small passing slice.
4. Commit the working leaf slice and repeat until the root goal applies cleanly without breaking checks.

## Validation

Every committed step leaves build, lint, and tests green on the working branch.

## Rollback

Revert only the active leaf experiment when an unexpected prerequisite is discovered.
