---
id: strangler-fig-migration
title: Strangler Fig Migration Pattern
description: Replace legacy systems incrementally around stable boundaries when an in-place upgrade is unsafe or impossible.
ecosystem: general
category: practice
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - migration
  - strangler-fig
  - architecture
  - legacy
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Route traffic back to the legacy implementation at the facade or routing seam without discarding new slices.
relatedRecipes:
  - strangler-fig-and-phased-rollout
  - branch-by-abstraction
  - feature-flag-cutover
  - golden-master-approval-testing
---

# Strangler Fig Migration Pattern

## Summary

Use the Strangler Fig pattern when a legacy component or framework **cannot be
upgraded in place** (for example AngularJS 1.x to modern Angular, or replacing
a monolith). Intercept traffic at a stable boundary, migrate one vertical
slice at a time, and retire the legacy path only after the last slice moves.
For multi-stage dark/light rollout mechanics, pair with
`strangler-fig-and-phased-rollout` and `feature-flag-cutover`.

## When to Use

- Target technology is a rewrite rather than a version bump.
- Big-bang rewrites would halt product delivery or create unmanageable regression risk.

## Steps

1. Identify the outer boundary (HTTP router, reverse proxy, API facade, or message queue) that directs work to the legacy system.
2. Add end-to-end characterization or approval tests (`golden-master-approval-testing`) across critical flows before replacing anything (`T-001`).
3. Build one small vertical slice in the new implementation behind the boundary (prefer a low-risk leaf route or read-only endpoint first).
4. Route traffic for that slice via a toggle (`feature-flag-cutover`), comparing parity against the legacy implementation.
5. Repeat slice by slice until zero traffic hits the legacy system, then remove the legacy code, compatibility bridge, and flags in a dedicated cleanup ticket.

## Validation

Confirm parity tests pass for each migrated slice, rollback toggles work immediately, and telemetry shows error rates within baseline.

## Rollback

Switch routing back to the legacy path at the facade/router boundary while diagnosing the migrated slice.

## Research

- [Martin Fowler — Strangler Fig Application](https://martinfowler.com/bliki/StranglerFigApplication.html) - checked 2026-12-30 (canonical Strangler Fig migration pattern)
