---
id: golden-master-approval-testing
title: Golden Master and Approval Testing for Legacy Code
description: Capture observable outputs as baseline approval artifacts to satisfy T-001 characterization tests when no specification exists.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: false
verifiedAt: "2026-12-31"
tags:
  - testing
  - characterization
  - golden-master
  - legacy
applicability:
  indicators:
    - no-tests-detected
    - low-test-confidence
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Remove flaky or over-broad baseline files and narrow captured inputs to deterministic seams.
relatedRecipes:
  - test-first-characterization
  - legacy-seams-and-dependency-breaking
  - dual-run-verification
  - strangler-fig-migration
  - branch-by-abstraction
  - jquery-to-vanilla
  - enzyme-to-testing-library
---

# Golden Master and Approval Testing for Legacy Code

## Summary

Legacy systems frequently have no written specification and no automated tests.
Golden Master (approval) testing captures the **current observable output**
(stdout, HTTP bodies, rendered markup, serialized JSON/CSV, SQL text, or
return values) across representative inputs and commits those approved files
as a regression baseline **before** you change any behavior.

This recipe is the **`T-001` bootstrap** (`requiresTests: false` because
gating the test-creation recipe on pre-existing tests would be circular). Run
it before applying refactoring or swap recipes such as `branch-by-abstraction`
or `strangler-fig-migration`.

## When to Use

- No reliable specification exists, but current behavior must be preserved.
- `analyze_repository` reports zero or low-confidence test coverage and you
  need a safety net (`T-001`) before touching legacy code.
- Starting a port or rewrite where old and new implementations must agree on
  observable outputs.

## Pre-checks

- Run `analyze_repository` and `suggest_seams` to identify deterministic entry
  boundaries and side effects (clocks, random generators, UUIDs, network, DB).
- Confirm you have a clean baseline checkout where the legacy code runs with
  its existing build command (or runtime command).
- Decide where baseline artifacts live (for example, a dedicated fixtures or
  approvals directory) and confirm they contain **no secrets or personal data**.
- Identify volatile fields that must be normalized/scrubbed before comparison
  (timestamps, PIDs, ephemeral tokens, unsorted map iteration order).

## Port Applicability

- **Language ports:** Capture inputs and outputs at a language-neutral boundary
  (CLI stdout/exit codes, JSON/protobuf payloads, files, or C ABI structs) so
  the exact same approved fixtures verify both the old and new languages.
- **Database ports:** Capture normalized query result sets (sorted rows, fixed
  timestamps, explicit column types) and generated SQL/schema snapshots rather
  than relying on live production tables or non-deterministic row order.
- **UI ports:** Capture user-visible rendered output, DOM/accessibility trees,
  or state snapshots for key user flows instead of private component internals
  (pairs well with `jquery-to-vanilla` and `enzyme-to-testing-library`).

## Chaining the Five Baseline Practices

```text
golden-master-approval-testing   <-- start here (T-001 bootstrap)
  -> branch-by-abstraction
  -> dual-run-verification
  -> feature-flag-cutover
  -> strangler-fig-migration (repeat slice by slice, then decommission legacy)
```

Capture, scrub, review, and approve baseline fixtures manually (MigrateMate
does not execute or record golden masters automatically); use `suggest_seams`
to locate seams and `update_ticket` to record `T-001` completion.

## Migration Steps

1. **Select a deterministic seam.**
   Pick the highest-value module, CLI command, or endpoint using
   `suggest_seams` and `analyze_hotspots`. Stub or isolate clocks, random IDs,
   external HTTP calls, and live database writes.
   - *Validation gate:* Run the target twice on one fixed input without
     changing code and compare raw outputs byte-for-byte.
   - *Exit criterion:* Remaining differences are documented and mapped to
     explicit normalization/scrubbing rules.
2. **Design a representative input corpus.**
   Collect inputs covering happy paths, empty/null inputs, numeric boundaries,
   malformed inputs, permission denials, and historically buggy edge cases.
   - *Validation gate:* Review corpus entries to confirm zero real credentials
     or personally identifiable data are included.
   - *Exit criterion:* Input corpus is committed under version control and
     covers all critical branches of the target flow.
3. **Capture and scrub baseline outputs.**
   Execute the **unchanged** legacy implementation over the input corpus.
   Normalize volatile fields (timestamps, random IDs, memory addresses,
   unsorted lists) into stable placeholders before saving outputs.
   - *Validation gate:* Re-run the capture script twice and confirm `git diff`
     on the generated outputs is empty.
   - *Exit criterion:* Repeated runs produce identical normalized output on
     the unchanged legacy baseline.
4. **Commit approved baselines as a regression gate.**
   Check in the approved baseline files and wire the comparison into the
   project's existing test command (or a minimal wrapper invoked by CI).
   - *Validation gate:* Temporarily alter one output line locally and verify
     the comparison check fails loudly with a readable diff; then revert that
     probe edit.
   - *Exit criterion:* The check passes cleanly on the baseline and fails on
     unapproved behavioral drift.
5. **Maintain and sharpen tests over time.**
   During migration, inspect every diff carefully to separate accidental
   regressions from intentional fixes. After the module stabilizes, replace
   coarse snapshots with focused unit and contract assertions where helpful.
   - *Validation gate:* Run the project's existing test command after each
     migration step and review every baseline update in code review.
   - *Exit criterion:* Zero unreviewed baseline updates merge; critical rules
     have explicit, human-readable assertions.

## Validation

- Running the approval check twice without changes produces zero diffs.
- Introducing a deliberate behavioral change causes the check to fail clearly.
- Fixtures contain no secrets, PII, or live external dependencies.

*Note on examples:* Golden-master runners exist for many stacks (for example,
ApprovalTests ports in the Research section below), or you can write a small
script that invokes the project's existing test/build command and diffs files.
No specific language tool is required.

## Rollback

If a baseline snapshot produces noisy or brittle diffs, do not disable the
entire gate. Isolate the volatile field behind a deterministic seam (clock,
RNG, sorting, or ID generator) or remove only the noisy fixture while keeping
the stable ones active.

## Research

- [ApprovalTests Documentation](https://approvaltests.com/) - checked 2026-12-31 (canonical approval / golden-master testing reference)
- [ApprovalTests GitHub Organization](https://github.com/approvals) - checked 2026-12-31 (multi-language approval testing libraries)
- [ApprovalTests.Python](https://github.com/approvals/ApprovalTests.Python) - checked 2026-12-31 (example scrubbing and approval workflow)
- [ApprovalTests.cpp](https://github.com/approvals/ApprovalTests.cpp) - checked 2026-12-31 (example compiled-language approval workflow)
- Book reference: Michael C. Feathers, *Working Effectively with Legacy Code* (Prentice Hall, 2004) — characterization tests, sensing, and separation techniques.
