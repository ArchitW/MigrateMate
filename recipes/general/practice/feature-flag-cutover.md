---
id: feature-flag-cutover
title: Feature-Flag Cutover and Fast Rollback
description: Decouple risky migration deployments from release cutovers using temporary flags, progressive rollout, kill switches, and explicit flag retirement.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-31"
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
  strategy: Disable the cutover flag (kill switch) to restore the legacy code path immediately without redeploying.
relatedRecipes:
  - golden-master-approval-testing
  - branch-by-abstraction
  - dual-run-verification
  - strangler-fig-migration
  - strangler-fig-and-phased-rollout
  - expand-and-contract-schema-migration
---

# Feature-Flag Cutover and Fast Rollback

## Summary

Feature-flag cutover decouples **deploying** migrated code from **exposing** it
to users. Deploy the new path turned **off** behind a temporary release toggle,
verify both states in automated tests, ramp exposure gradually with a kill
switch and rollback plan that survives the cutover, and remove the flag once
the new path stabilizes so dead toggles do not accumulate.

## When to Use

- High-risk runtime, routing, HTTP client, ORM, database, or payment-path
  cutovers where redeployment rollback is too slow.
- Paired with `strangler-fig-migration`, `branch-by-abstraction`, or
  `dual-run-verification`.
- Progressive exposure is needed (internal users → canary cohort → 100%).

## Pre-checks

- Confirm baseline tests pass via the project's existing test command.
- Confirm the flag evaluation mechanism fails **safe** (if config/flag lookup
  fails, it defaults to the known-good legacy path).
- Assign one owner, one removal target date, and explicit rollback triggers
  (error-rate threshold, latency threshold, or business-invariant violation).
- Confirm data written while the flag is **on** remains readable by the legacy
  path if you roll back (avoid irreversible one-way writes until after soak).

## Port Applicability

- **Language ports:** Evaluate the flag at the router, worker dispatcher, or
  FFI boundary so traffic flips between legacy and ported binaries/modules
  without restarting every upstream caller.
- **Database ports:** Separate read flags from write flags (dual-write +
  backfill first per `expand-and-contract-schema-migration`) so toggling reads
  back to the old store never loses writes committed during rollout.
- **UI ports:** Evaluate the flag at the route or shell boundary so users get a
  consistent screen flow (avoid mixing half-old and half-new state for the same
  session unless both share one state contract).

## Chaining the Five Baseline Practices

```text
golden-master-approval-testing
  -> branch-by-abstraction
  -> dual-run-verification
  -> feature-flag-cutover           <-- progressive rollout + kill switch
  -> strangler-fig-migration (repeat slice by slice, then decommission legacy)
```

Configure flags, monitor rollout metrics, and retire flags manually
(MigrateMate does not manage runtime flag providers); record flag owner,
target removal date, and rollback test evidence with `update_ticket`.

## Migration Steps

1. **Create the temporary cutover flag with a safe default.**
   Name the flag after the migration goal (for example,
   `use-new-checkout-path`), default it to `false` (legacy path), and record
   its owner and removal ticket/date.
   - *Validation gate:* Verify behavior when the flag source is absent or
     returns an error; it must resolve to the safe default.
   - *Exit criterion:* Default-off and fail-safe behavior are documented and
     tested.
2. **Test both flag states.**
   Extend the project's existing test suite so CI exercises **both** flag-off
   (legacy) and flag-on (migrated) code paths on the same behavioral checks.
   - *Validation gate:* Run the project's existing build command and test
     command with both states explicitly exercised.
   - *Exit criterion:* Both paths pass 100% of required tests; neither path
     relies on untested fallback branches.
3. **Deploy dark and confirm kill switch readiness.**
   Deploy the change with the flag `false`. Confirm operators know where the
   kill switch lives, how fast it propagates, and which dashboards show errors,
   latency, and domain invariants.
   - *Validation gate:* Trigger a staging flip `false -> true -> false` and
     measure propagation time.
   - *Exit criterion:* Kill switch restores the legacy path cleanly within the
     agreed rollback budget.
4. **Ramp exposure progressively.**
   Advance exposure in small steps (internal/test accounts → small canary
   percentage → broader cohorts → 100%). Pause at each stage long enough to
   observe real traffic and compare against rollback triggers.
   - *Validation gate:* Monitor error rate, latency, and business metrics at
     each step; verify rollback still works **after** ramping past the first
     cohort and **before** deleting legacy code.
   - *Exit criterion:* 100% of traffic runs on the new path for an agreed soak
     window with metrics within baseline and zero rollback triggers fired.
5. **Retire the flag and legacy path (mandatory cleanup).**
   In a dedicated cleanup ticket after soak completes, remove the flag check,
   legacy branch, dead tests, and flag configuration entry.
   - *Validation gate:* Search the codebase for the flag name and run the
     project's existing build and test commands.
   - *Exit criterion:* Zero references to the retired flag or legacy path
     remain and `verify_checkpoint` reports clean cleanup scope.

## Validation

- Automated tests cover both flag-off and flag-on paths.
- Fail-safe behavior defaults to the legacy path when flag lookup fails.
- Explicit rollback drill (`true -> false`) succeeds before reaching 100%.
- Cleanup ticket removes the flag after the soak period.

*Note on examples:* Use your existing config file, environment variable, or
feature-flag provider (for example, an OpenFeature-compatible SDK linked
below). No specific language tool is required.

## Rollback

Flip the cutover flag (kill switch) back to `false` to route immediately back
to the legacy path without redeploying. Preserve the new code behind the off
flag and capture failing inputs/logs so the fix can be verified before the next
rollout attempt. Keep rollback intact until step 5 completes (soak passed).

## Research

- [Martin Fowler — Feature Toggles](https://martinfowler.com/articles/feature-toggles.html) - checked 2026-12-31 (toggle taxonomy, testing both states, and retirement guidance)
- [OpenFeature Reference Documentation](https://openfeature.dev/docs/reference/intro/) - checked 2026-12-31 (vendor-neutral, multi-language feature-flag evaluation interface)
- [Google SRE Workbook — Canarying Releases](https://sre.google/workbook/canarying-releases/) - checked 2026-12-31 (progressive traffic ramping, metrics evaluation, and rollback criteria)
- [Martin Fowler — Canary Release](https://martinfowler.com/bliki/CanaryRelease.html) - checked 2026-12-31 (incremental cohort exposure and fast rollback)
- [Martin Fowler — Blue Green Deployment](https://martinfowler.com/bliki/BlueGreenDeployment.html) - checked 2026-12-31 (switchable deployment rollback pattern)
