---
id: feature-flag-cutover
title: Feature-Flag Cutover and Fast Rollback
description: Decouple risky migration deployments from release cutovers using temporary flags, shadow checks, and explicit flag retirement.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - feature-flags
  - rollout
  - rollback
  - migration
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Disable the cutover flag to restore the legacy code path immediately without redeploying.
relatedRecipes:
  - strangler-fig-migration
  - strangler-fig-and-phased-rollout
  - branch-by-abstraction
---

# Feature-Flag Cutover and Fast Rollback

## Summary

Feature flags turn a risky release cutover into a reversible runtime switch.
Deploy migrated code turned **off**, verify both old and new paths in tests,
ramp traffic gradually while watching error rates and latency, and delete the
flag once the new path stabilizes so toggles do not rot in the codebase.

## When to Use

- High-risk runtime, routing, HTTP client, ORM, or payment-path cutovers where redeployment rollback is too slow.
- Paired with `strangler-fig-migration` or `branch-by-abstraction`.

## Steps

1. Name the flag after the migration goal (for example `use-new-checkout-api`), define a safe default (`false` / legacy path), and set an owner and removal target date.
2. Add automated tests exercising **both** flag-off (legacy) and flag-on (migrated) code paths.
3. Deploy with the flag off; optionally run shadow comparisons in staging/canary without altering user-visible responses.
4. Ramp exposure incrementally (internal → small percentage → 100%) while monitoring errors, latency, and business metrics.
5. Test rollback once explicitly (toggle back to legacy) before reaching 100%.
6. In a dedicated cleanup ticket after stability holds, remove the flag branch, legacy code, and obsolete tests.

## Validation

Confirm both flag states pass automated tests, rollback toggle restores legacy behavior cleanly, and cleanup ticket removes the temporary flag.

## Rollback

Turn the flag off to route immediately back to the legacy path while investigating discrepancies.

## Research

- [Martin Fowler — Feature Toggles](https://martinfowler.com/articles/feature-toggles.html) - checked 2026-12-30 (canonical feature-flag taxonomy, testing, and retirement guidance)
