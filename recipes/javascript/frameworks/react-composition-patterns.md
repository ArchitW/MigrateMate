---
id: react-composition-patterns
title: React Component Composition Patterns
description: Replace boolean-prop proliferation and rigid monoliths with compound components and explicit composition variants.
ecosystem: javascript
category: framework
risk: low
status: stable
requiresTests: true
tags:
  - react
  - composition
  - maintainability
applicability:
  files:
    - package.json
  packageDependencies:
    - react
  indicators:
    - react
validation:
  commands:
    - npm test
rollback:
  strategy: Keep thin compatibility wrapper props temporarily while callers migrate to compound subcomponents.
relatedRecipes:
  - react-architecture-review
  - code-simplification-and-cleanup
---

# React Component Composition Patterns

## Summary

Keep reusable UI components flexible without accumulating mutually conflicting boolean flags (`isCompact`, `withHeader`, `hideFooter`).

## When to Use

- UI components with growing flag combinations, conditional branches, or deep prop drilling.

## Steps

1. Replace multi-boolean mode flags with explicit named variants or slot composition (`children`, compound subcomponents).
2. Lift shared coordination state into a narrow context provider rather than passing props through intermediate wrappers.
3. Keep domain-specific components separate from low-level design-system primitives.

## Validation

Verify existing callers and UI rendering tests pass cleanly across variants.

## Rollback

Expose compatibility props in a thin wrapper component if any caller cannot migrate immediately.
