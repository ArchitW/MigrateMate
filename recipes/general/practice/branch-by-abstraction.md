---
id: branch-by-abstraction
title: Branch by Abstraction for Safe Dependency Swaps
description: Replace a deeply coupled library, client, or data layer incrementally behind a shared interface without long-lived feature branches.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-31"
tags:
  - refactoring
  - migration
  - abstraction
  - legacy
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Switch the abstraction binding back to the legacy adapter without reverting migrated callers.
relatedRecipes:
  - golden-master-approval-testing
  - dual-run-verification
  - feature-flag-cutover
  - strangler-fig-migration
  - legacy-seams-and-dependency-breaking
  - mysql-ext-to-pdo
  - request-to-undici
  - moment-to-temporal
---

# Branch by Abstraction for Safe Dependency Swaps

## Summary

Branch by Abstraction replaces a deeply coupled dependency (HTTP client, date
library, database driver, mail sender, or storage backend) on the main branch
without freezing development on a long-lived migration branch. Define one
narrow interface covering only the operations your code uses, move callers
behind it incrementally, implement the new adapter alongside the old one, cut
over, and remove the old adapter and dependency cleanly.

Concrete instances in this repo include `mysql-ext-to-pdo` (database driver
swap behind a helper seam), `request-to-undici` (HTTP client swap), and
`moment-to-temporal` (date/time boundary swap).

## When to Use

- Replacing a library, driver, or internal subsystem imported across many call
  sites.
- Long-lived migration branches cause repeated merge conflicts.
- You need instant rollback to the old implementation while keeping caller
  refactors merged.

## Pre-checks

- Use `map_dependencies` and `suggest_seams` (plus a repository search for the
  old dependency's imports/symbols) to locate every call site.
- Confirm the project's existing build command and test command pass before
  introducing the abstraction.
- Ensure baseline behavior is pinned (`golden-master-approval-testing` if no
  tests exist yet).
- Confirm you keep structural refactors and behavior changes in separate
  commits (see `two-hats-refactoring-discipline`).

## Port Applicability

- **Language ports:** Wrap the foreign or legacy module behind a narrow
  function/struct/interface boundary (for example, an explicit FFI header or
  IPC adapter) so callers move once regardless of implementation language.
- **Database ports:** Wrap queries behind a data-access interface speaking the
  domain contract rather than driver-specific handles or SQL dialect quirks;
  combine schema evolution with `expand-and-contract-schema-migration` and
  `mysql-ext-to-pdo`.
- **UI ports:** Wrap the legacy widget, styling helper, or client SDK behind a
  thin component/hook/adapter API so screens migrate incrementally without
  exposing third-party internals to every view.

## Chaining the Five Baseline Practices

```text
golden-master-approval-testing
  -> branch-by-abstraction
  -> dual-run-verification
  -> feature-flag-cutover
  -> strangler-fig-migration (repeat slice by slice, then decommission legacy)
```

Create the interface, migrate callers, and audit removed references manually
(MigrateMate does not generate or rewrite adapters automatically); track each
slice with `update_ticket` and `verify_checkpoint`.

## Migration Steps

1. **Define a minimal abstraction.**
   Design the smallest interface, header, or module contract covering only the
   operations your application actually uses. Do not mirror the old library's
   entire API surface.
   - *Validation gate:* Review the interface against real call sites to confirm
     it leaks no legacy-specific types, errors, or global state.
   - *Exit criterion:* The abstraction compiles/checks cleanly using the
     project's existing build command with zero behavior change.
2. **Wrap the legacy implementation and pin its contract.**
   Implement the abstraction by delegating to the legacy dependency and attach
   a shared contract test suite covering normal outputs, edge cases, and error
   mapping.
   - *Validation gate:* Run the project's existing test command against the
     legacy adapter.
   - *Exit criterion:* All contract tests pass identically through the
     abstraction.
3. **Migrate callers incrementally.**
   Move call sites from direct legacy imports to the abstraction in small,
   behavior-preserving commits. Keep the build green on every merge.
   - *Validation gate:* Run the project's existing build command and test
     command after each caller batch, and verify the direct-import count for
     the legacy dependency decreases strictly.
   - *Exit criterion:* Zero application call sites bypass the abstraction
     (only the legacy adapter imports the old dependency).
4. **Implement the replacement adapter.**
   Build the new implementation satisfying the exact same interface and error
   contract. Run the **same** contract test suite against both adapters.
   - *Validation gate:* Run the project's existing test command parameterized
     over both the legacy adapter and the new adapter.
   - *Exit criterion:* Both adapters pass 100% of the shared contract tests.
5. **Dual-run and cut over safely.**
   Use `dual-run-verification` to compare real or replayed results across both
   adapters, then switch the active binding using `feature-flag-cutover`.
   - *Validation gate:* Verify both flag states pass tests and practice one
     rollback back to the legacy adapter.
   - *Exit criterion:* The new adapter serves 100% of traffic for an agreed
     soak period with metrics within baseline.
6. **Delete the legacy adapter and unused dependency.**
   Remove the old adapter, dead configuration, old dependency declaration, and
   temporary toggle in a dedicated cleanup commit. Remove the abstraction too
   only if it adds no ongoing value.
   - *Validation gate:* Search the repository for remaining references to the
     old dependency and run the project's existing build and test commands.
   - *Exit criterion:* Zero references to the retired dependency remain and
     `verify_checkpoint` shows only cleanup-scoped changes.

## Validation

- Both legacy and replacement adapters pass the exact same contract test suite.
- Direct legacy imports drop to zero outside the legacy adapter before cutover,
  and to zero across the whole repository after cleanup.
- The project's existing build command and test command pass after every step.

*Note on examples:* Contract tests should run via whatever test harness the
repository already uses (no specific package manager or test runner is
required).

## Rollback

Switch the factory, dependency-injection binding, or configuration flag back to
the legacy adapter immediately. Because callers only know the abstraction, no
caller commits need to be reverted.

## Research

- [Martin Fowler — Branch by Abstraction](https://martinfowler.com/bliki/BranchByAbstraction.html) - checked 2026-12-31 (canonical safe dependency-swap pattern)
- [Trunk Based Development — Branch by Abstraction](https://trunkbaseddevelopment.com/branch-by-abstraction/) - checked 2026-12-31 (mainline integration mechanics, avoiding long-lived branches, and cleanup steps)
- [Martin Fowler — Parallel Change (Expand and Contract)](https://martinfowler.com/bliki/ParallelChange.html) - checked 2026-12-31 (expand-migrate-contract lifecycle applicable to database and API boundary swaps)
