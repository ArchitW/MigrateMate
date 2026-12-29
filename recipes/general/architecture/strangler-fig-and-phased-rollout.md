---
id: strangler-fig-and-phased-rollout
title: Strangler Fig and Multi-Phase Safe Rollout
description: Replace legacy modules and data flows gradually through dark launches, feature gates, shadow checks, and explicit retirement cleanup.
ecosystem: general
category: architecture
risk: high
status: stable
requiresTests: true
tags:
  - migration
  - rollout
  - architecture
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Route traffic back to the legacy path via the feature flag or compatibility boundary without losing state.
relatedRecipes:
  - legacy-deprecation-and-migration
  - modernization-exit-criteria
---

# Strangler Fig and Multi-Phase Safe Rollout

## Summary

Avoid high-risk full rewrites by routing features incrementally from legacy paths to tested modern paths across controlled stages.

## When to Use

- Replacing monolithic endpoints, database layers, or critical payment and authentication flows.

## Steps

1. Place a stable interface wrapper or routing boundary in front of the legacy component.
2. Build and test the replacement slice behind a toggle or shadow verification path (Dark phase: read/compare without affecting primary output).
3. Shift traffic incrementally while monitoring error rates and behavioral parity (Light phase).
4. Once parity and stability hold, remove feature flags, compatibility shims, and retired legacy files in a dedicated cleanup ticket (Sunset phase).

## Validation

Verify shadow parity checks, automated tests, and rollback toggle behavior before increasing cutover share.

## Rollback

Flip the routing flag back to the legacy boundary immediately while investigating discrepancies.
