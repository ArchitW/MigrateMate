---
id: legacy-deprecation-and-migration
title: Legacy Deprecation and Staged Migration
description: Plan safe phased cutovers using compatibility shims, version isolation, and clear rollback paths.
ecosystem: general
category: architecture
risk: medium
status: stable
requiresTests: true
tags:
  - migration
  - deprecation
  - architecture
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Route traffic or callers back through the compatibility shim until the replacement path is fixed.
relatedRecipes:
  - spec-driven-planning
  - api-boundary-design
---

# Legacy Deprecation and Staged Migration

## Summary

Replace deprecated APIs, vendored dependencies, and legacy entrypoints through controlled seams rather than risky big-bang rewrites.

## When to Use

- Upgrading major language runtimes or replacing unmaintained libraries.
- Consolidating duplicate third-party copies or split legacy scripts.

## Steps

1. Inventory every call site, dependency constraint, and runtime extension used by legacy modules.
2. Introduce a thin compatibility adapter so call sites decouple from the underlying implementation.
3. Migrate one consumer slice at a time behind tests or dual-read verification where applicable.
4. Remove deprecated shims and archived duplicate files only after all callers run cleanly on the new path.

## Validation

Verify old compatibility paths remain isolated and all migrated paths pass automated checks.

## Rollback

Restore the previous adapter delegation target without rewriting downstream callers.
