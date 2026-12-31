---
id: strangler-fig-migration
title: Strangler Fig Migration Pattern
description: Replace legacy systems incrementally around stable boundaries when an in-place upgrade is unsafe or impossible.
ecosystem: general
category: practice
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-31"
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
  strategy: Route traffic back to the legacy implementation at the facade or routing seam without discarding migrated slices.
relatedRecipes:
  - strangler-fig-and-phased-rollout
  - golden-master-approval-testing
  - branch-by-abstraction
  - dual-run-verification
  - feature-flag-cutover
  - angularjs-to-angular
  - aspnet-mvc-to-core
  - expand-and-contract-schema-migration
---

# Strangler Fig Migration Pattern

## Summary

Use the Strangler Fig pattern when a legacy system or framework **cannot be
upgraded in place** (for example, a full language port, a framework rewrite, or
a service extraction). Place a stable interception boundary in front of the
legacy system, migrate one small vertical slice at a time behind that boundary,
and retire the legacy path only after zero traffic reaches it.

This recipe complements `strangler-fig-and-phased-rollout` (which summarizes
the high-level architecture rollout stages) with step-by-step execution gates
and port-specific boundary guidance.

## When to Use

- The target change is a rewrite, platform move, or service extraction rather
  than an in-place version bump.
- A big-bang rewrite would halt feature delivery or create unacceptable
  regression risk.
- You can isolate callers behind one boundary (router, proxy, API facade,
  library interface, or message consumer).

## Pre-checks

- Run `analyze_repository` and `map_dependencies` to identify entrypoints,
  shared hubs, and dependency cycles before choosing the first slice.
- Confirm you have a stable baseline: the project's existing build command and
  test command pass on an unmodified checkout.
- If the target area has no tests, run `golden-master-approval-testing` first
  to establish baseline coverage (`T-001`).
- Record known operational metrics (error rate, latency, throughput, key domain
  counts) so post-cutover comparisons have a reference.
- Confirm the chosen routing or facade boundary can switch traffic back to the
  legacy implementation without redeploying new slices.

## Port Applicability

- **Language ports:** Place the boundary at a process, IPC, HTTP, CLI, or FFI
  signature (for example, a C ABI wrapper or subprocess contract) so callers
  do not care which language serves a slice.
- **Database ports:** Place the boundary at the SQL protocol, repository
  interface, or view/synonym layer; combine schema transitions with
  `expand-and-contract-schema-migration` and dual-write parity checks.
- **UI ports:** Place the boundary at the route table, micro-frontend mount, or
  public component API so migrated pages/components coexist with legacy screens
  under shared navigation and session state (for example, `angularjs-to-angular`
  or `aspnet-mvc-to-core`).

## Chaining the Five Baseline Practices

These five stack-agnostic practices chain into one repeatable migration loop:

```text
golden-master-approval-testing
  -> branch-by-abstraction
  -> dual-run-verification
  -> feature-flag-cutover
  -> strangler-fig-migration (repeat slice by slice, then decommission legacy)
```

Execute the decomposition, parity comparisons, and decommissioning steps
manually (MigrateMate does not automate traffic routing or behavioral diffing);
track progress, decisions, and scope with `update_ticket` and
`verify_checkpoint`.

## Migration Steps

1. **Choose the outer boundary and first slice.**
   Pick the narrowest stable seam (HTTP router, reverse proxy, API facade, FFI
   contract, or message queue) and select one low-risk, read-only or leaf slice
   first.
   - *Validation gate:* Diagram or list every caller crossing the boundary and
     verify no caller bypasses it directly.
   - *Exit criterion:* One boundary owner and one bounded slice are documented
     in the migration plan (`generate_migration_plan` or ticket notes).
2. **Capture baseline behavior (`T-001`).**
   Use `golden-master-approval-testing` to record observable outputs (status
   codes, payloads, error shapes, side effects) across happy paths, empty
   inputs, boundaries, and error cases.
   - *Validation gate:* Run the project's existing test command against the
     unchanged legacy code across the captured fixtures.
   - *Exit criterion:* All baseline fixtures pass deterministically with zero
     live external state required.
3. **Implement the migrated slice behind the boundary.**
   Build the replacement slice behind the boundary (using
   `branch-by-abstraction` if callers share an internal interface). Keep legacy
   behavior intact for all unmigrated slices.
   - *Validation gate:* Run the project's existing build command and test
     command for both the legacy path and the new slice.
   - *Exit criterion:* The new slice passes the same baseline fixtures as the
     legacy path.
4. **Verify parity with side-by-side runs.**
   Run `dual-run-verification` on identical inputs (shadow/replay in staging or
   read-only production mirroring) to uncover edge-case mismatches before
   shifting real users.
   - *Validation gate:* Diff old and new outputs using explicit nondeterminism
     tolerance rules (timestamps, IDs, ordering, floats).
   - *Exit criterion:* Unexplained diff rate is zero across representative
     traffic or test replay inputs.
5. **Cut over incrementally behind a reversible switch.**
   Route traffic for the slice using `feature-flag-cutover` (internal → small
   cohort → 100%) while monitoring errors, latency, and domain invariants.
   - *Validation gate:* Exercise the rollback switch once before reaching 100%
     and confirm the legacy path still serves cleanly.
   - *Exit criterion:* 100% of traffic for the slice runs on the new path for
     an agreed soak window with error rates and latency within baseline.
6. **Repeat and decommission legacy code.**
   Repeat steps 1–5 for the remaining slices. Once zero traffic reaches the
   legacy implementation, delete legacy code, dead routes, compatibility bridges,
   and temporary flags in a dedicated cleanup ticket.
   - *Validation gate:* Run the project's existing build and test commands
     after removal and inspect logs/telemetry for zero hits on retired routes.
   - *Exit criterion:* Zero active references to the retired legacy path remain
     and `verify_checkpoint` reports no unapproved scope drift.

## Validation

- Run the project's existing build command and test command on every slice.
- Confirm every migrated slice passes the same baseline fixtures as legacy.
- Confirm the rollback toggle at the boundary restores legacy behavior without
  redeployment or data loss.
- Confirm zero traffic reaches retired routes before deleting legacy code.

*Note on examples:* Validate with your stack's own runner (for example, a test
target in `Makefile`, a language test runner, or a CI workflow job). No
specific language tool is required.

## Rollback

Switch routing at the facade, proxy, or boundary configuration back to the
legacy implementation immediately. Keep migrated slice code and failing parity
inputs so you can reproduce and fix the discrepancy offline without losing
progress.

## Research

- [Martin Fowler — Strangler Fig Application](https://martinfowler.com/bliki/StranglerFigApplication.html) - checked 2026-12-31 (canonical Strangler Fig incremental replacement pattern)
- [Martin Fowler — Patterns of Legacy Displacement](https://martinfowler.com/articles/patterns-legacy-displacement/) - checked 2026-12-31 (interception boundaries, critical-path migration, and legacy retirement)
- [Microsoft Learn — Strangler Fig Pattern](https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig) - checked 2026-12-31 (facade routing, incremental coexistence, and decommissioning guidance)
