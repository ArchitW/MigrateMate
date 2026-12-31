---
id: dual-run-verification
title: Dual-Run Side-by-Side Verification
description: Run old and new implementations side by side on identical inputs and diff outputs using explicit nondeterminism tolerance rules.
ecosystem: general
category: practice
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-31"
tags:
  - testing
  - verification
  - dual-run
  - migration
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Disable the shadow/candidate execution path while continuing to serve the legacy control result exclusively.
relatedRecipes:
  - golden-master-approval-testing
  - branch-by-abstraction
  - feature-flag-cutover
  - strangler-fig-migration
  - expand-and-contract-schema-migration
---

# Dual-Run Side-by-Side Verification

## Summary

Dual-run (shadow / science-experiment) verification executes the **control**
(legacy) and **candidate** (new) implementations on the same inputs, always
returns the control result to users, and logs structured diffs and timing
comparisons. This catches real-world data shapes and edge cases that synthetic
unit tests miss before you shift production traffic.

## When to Use

- Replacing critical calculations, parsers, queries, routing logic, or pricing
  rules where silent behavioral drift is unacceptable.
- Between `branch-by-abstraction` (or implementing a `strangler-fig-migration`
  slice) and `feature-flag-cutover`.
- Verifying a language port or database query rewrite against live or replayed
  traffic without affecting user-visible output.

## Pre-checks

- Confirm baseline tests pass via the project's existing test command
  (`golden-master-approval-testing` provides the offline floor first).
- Confirm the candidate execution path has **zero unintended side effects**:
  reads only, writes to an isolated shadow store, or stubs outbound mutations
  (payments, emails, webhooks, queues).
- Bound candidate resource usage (timeouts, concurrency limits, sampling rate)
  so a slow or crashing candidate cannot degrade the control path.
- Ensure candidate exceptions are caught, recorded, and never propagate to the
  caller.
- Strip or hash sensitive fields before emitting mismatch logs.

## Port Applicability

- **Language ports:** Run control and candidate side by side across a shared
  RPC/CLI/FFI harness using identical serialized inputs, then compare canonical
  serialized outputs and exit/error codes.
- **Database ports:** Replay read queries against both old and new engines (or
  new schema views), normalize row ordering and type formatting, and never
  double-execute non-idempotent writes directly against production state.
- **UI ports:** Dual-run underlying view-model/API/state reducers or shadow
  hydration calculations behind the component API; verify rendered parity via
  automated checks before flipping user-visible screens.

## Chaining the Five Baseline Practices

```text
golden-master-approval-testing
  -> branch-by-abstraction
  -> dual-run-verification          <-- prove runtime parity before cutover
  -> feature-flag-cutover
  -> strangler-fig-migration (repeat slice by slice, then decommission legacy)
```

Build the dual-run harness, diff comparator, and mismatch logs manually
(MigrateMate does not execute shadow traffic or compare outputs automatically);
log resolved tolerances in your ticket notes (`update_ticket`).

## Tolerance Rules for Nondeterminism

Define explicit, reviewed rules **before** starting comparison so real bugs are
never hidden inside blanket ignores:

| Source of Nondeterminism | Rule to Apply | What Must Still Fail |
| --- | --- | --- |
| Timestamps / clock values | Freeze clock in replay or compare within an explicit time window (for example, `<= 1s` or normalized placeholder) | Wrong timezone, wrong date math, missing field |
| Generated IDs / tokens | Mask format-validated UUID/opaque IDs during equality check | Wrong ID format, empty ID, reused ID collision |
| Unordered collections | Sort both sides by a canonical stable key before diffing | Missing/extra element, duplicate count mismatch |
| Floating-point values | Use explicit absolute or relative epsilon justified by domain precision | NaN, Infinity, sign mismatch, out-of-range error |
| Error messages | Compare structured error code/category/status first; normalize volatile stack paths | Different error class, silent success on invalid input |
| Side effects | Record intended writes/events as data structures in shadow mode and compare payloads | Extra write, skipped event, wrong recipient/amount |

## Migration Steps

1. **Isolate side effects and wrap candidate execution.**
   Put the candidate behind a guard that catches all errors, enforces a strict
   timeout, and disables or redirects external writes.
   - *Validation gate:* Inject a forced error and a slow sleep into the
     candidate in staging and run the project's existing test command.
   - *Exit criterion:* Control output, status, and latency remain intact when
     the candidate fails or times out.
2. **Define canonical serialization and tolerance rules.**
   Document each field-level normalization/tolerance rule in code and review it
   with the domain owner.
   - *Validation gate:* Run unit tests on the comparator itself with both
     benign differences (must match) and real regressions (must mismatch).
   - *Exit criterion:* Comparator distinguishes approved tolerances from real
     bugs with zero blanket wildcards.
3. **Run dual execution on replayed or sampled traffic.**
   Start with offline replayed fixtures, then optionally enable a small
   percentage of live read-only shadow traffic (configurable off by default).
   - *Validation gate:* Verify mismatch logs record input key/hash, diff
     summary, control/candidate timings, and zero secrets/PII.
   - *Exit criterion:* Agreed sample volume completes with zero impact to
     control error rate or tail latency.
4. **Triage and resolve every mismatch.**
   Classify each mismatch as (a) candidate bug, (b) pre-existing legacy bug
   (record decision explicitly), or (c) missing normalization rule. Fix one
   class at a time and add a regression fixture for each bug found.
   - *Validation gate:* Re-run the project's existing test command and the
     dual-run comparison after each fix batch.
   - *Exit criterion:* Zero unexplained mismatches remain across the agreed
     sample window and candidate latency meets budget.
5. **Retire the dual-run harness after cutover.**
   Once `feature-flag-cutover` completes 100% rollout and soak, delete the
   shadow execution branch, comparator glue, and extra logging overhead in a
   cleanup ticket.
   - *Validation gate:* Run the project's existing build and test commands and
     confirm zero dual-run overhead remains.
   - *Exit criterion:* Single active implementation serves traffic and
     `verify_checkpoint` confirms clean scope.

## Validation

- Comparator tests prove both benign tolerance matches and real bug failures.
- Fault-injection test proves candidate crashes/timeouts never break control.
- Zero unexplained diffs remain before proceeding to `feature-flag-cutover`.
- Logs contain zero secrets or sensitive payloads.

*Note on examples:* Parallel-experiment libraries (such as GitHub Scientist
linked below) demonstrate the pattern, or you can write a small in-process
wrapper using the repository's existing test and runtime setup. No specific
language tool is required.

## Rollback

Turn off the shadow/dual-run configuration flag immediately to stop invoking
the candidate and eliminate extra CPU, memory, and I/O load. Control behavior
never changes during rollback.

## Research

- [GitHub Scientist Repository](https://github.com/github/scientist) - checked 2026-12-31 (control/candidate experiment model, mismatch capture, and error isolation)
- [GitHub Engineering — Scientist: Measure Twice, Cut Over Once](https://github.blog/engineering/architecture-optimization/scientist/) - checked 2026-12-31 (shadow execution rationale and production diffing lessons)
- [Martin Fowler — Dark Launching](https://martinfowler.com/bliki/DarkLaunching.html) - checked 2026-12-31 (running new paths silently behind live traffic before exposure)
- [Google SRE Book — Testing for Reliability](https://sre.google/sre-book/testing-reliability/) - checked 2026-12-31 (verification boundaries and staged reliability checks)
- [Scientist Multi-Language Ports](https://github.com/scientist-project) - checked 2026-12-31 (community ports showing the stack-agnostic pattern)
