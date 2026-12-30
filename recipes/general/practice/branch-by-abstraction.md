---
id: branch-by-abstraction
title: Branch by Abstraction for Safe Dependency Swaps
description: Replace a deeply coupled library, client, or data layer incrementally behind a shared interface without long-lived feature branches.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - refactoring
  - migration
  - abstraction
  - legacy
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Switch the abstraction implementation back to the legacy adapter without reverting caller migrations.
relatedRecipes:
  - feature-flag-cutover
  - legacy-seams-and-dependency-breaking
  - strangler-fig-migration
---

# Branch by Abstraction for Safe Dependency Swaps

## Summary

Branch by Abstraction lets you replace a core dependency (HTTP client, date
library, ORM, mail provider, or storage backend) on the main branch without
freezing development on a long-lived migration branch. Introduce one narrow
abstraction, move callers incrementally behind it, build the new adapter beside
the old one, cut over, and remove the old adapter and abstraction if redundant.

## When to Use

- Replacing a library imported across dozens or hundreds of call sites.
- Long-lived Git branches keep hitting merge conflicts during migration.

## Steps

1. Define a minimal interface/helper representing only the operations your application actually uses (do not mirror the old library's entire API).
2. Wrap the legacy library in the first implementation and pin its behavior with contract tests (`T-001`).
3. Migrate callers in small, behavior-preserving commits to call the abstraction instead of the legacy library directly.
4. Implement the replacement library as a second adapter passing the **same** contract test suite.
5. Cut over traffic (optionally behind a toggle via `feature-flag-cutover`), verify stability, and delete the legacy adapter and unused dependency in a cleanup commit.

## Validation

Confirm both old and new adapters satisfy the shared contract test suite and zero direct imports of the legacy library remain after cleanup.

## Rollback

Switch the factory/config binding back to the legacy adapter immediately; migrated callers remain valid.

## Research

- [Martin Fowler — Branch by Abstraction](https://martinfowler.com/bliki/BranchByAbstraction.html) - checked 2026-12-30 (canonical safe dependency-swap pattern)
