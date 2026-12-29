---
id: react-performance-best-practices
title: React Rendering and Async Waterfall Optimization
description: Eliminate async request waterfalls, trim client bundle size, and prevent avoidable re-renders in React apps.
ecosystem: javascript
category: framework
risk: low
status: stable
requiresTests: true
tags:
  - react
  - performance
  - bundling
applicability:
  files:
    - package.json
  packageDependencies:
    - react
  indicators:
    - react
    - nextjs
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert lazy-loading boundaries or memoization edits if bundle splitting introduces hydration or UX regressions.
relatedRecipes:
  - react-architecture-review
  - performance-profiling-and-tuning
---

# React Rendering and Async Waterfall Optimization

## Summary

Address highest-impact frontend bottlenecks first: sequential async waterfalls, oversized client bundles, and expensive re-render loops.

## When to Use

- Slow route transitions, bloated JavaScript bundles, or sluggish interactive lists.

## Steps

1. Parallelize independent fetches with `Promise.all` instead of awaiting unrelated calls sequentially.
2. Lazy-load heavy non-critical editors, charts, and modals so initial page bundles stay small.
3. Avoid barrel re-export bloat and verify client/server boundaries do not serialize large unused objects.
4. Profile component commits before adding `memo`, `useMemo`, or state splitting around fast-changing subtrees.

## Validation

Compare build bundle sizes and rendering measurements before and after changes.

## Rollback

Restore eager imports or previous state grouping per affected route.
