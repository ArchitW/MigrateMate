---
id: performance-profiling-and-tuning
title: Evidence-Driven Performance Profiling and Tuning
description: Measure real latency, query count, and payload size bottlenecks before optimizing hot paths.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
tags:
  - performance
  - profiling
  - optimization
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Revert the optimization if measurements do not confirm clear improvement without added complexity.
relatedRecipes:
  - senior-code-review
  - observability-and-error-handling
---

# Evidence-Driven Performance Profiling and Tuning

## Summary

Focus optimization strictly on measured bottlenecks such as N+1 database queries, blocking waterfalls, and oversized assets.

## When to Use

- Slow page loads, database-heavy loops, or bloated runtime bundles.

## Steps

1. Establish a baseline measurement (query count, execution timing, bundle size) before making changes.
2. Eliminate N+1 queries inside loops and replace repeated full-table reads with targeted indexed queries.
3. Defer or paginate unbounded queries and stream large exports instead of buffering everything in memory.
4. Re-measure after each optimization and reject changes that trade correctness or clarity for negligible gain.

## Validation

Compare before-and-after measurements and confirm full functional tests remain green.

## Rollback

Revert to the simpler baseline implementation if complexity outweighs measured gains.
