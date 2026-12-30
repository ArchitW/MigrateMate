---
id: golden-master-approval-testing
title: Golden Master and Approval Testing for Legacy Code
description: Capture observable outputs as baseline approval artifacts to satisfy T-001 characterization tests when no specification exists.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: false
verifiedAt: "2026-12-30"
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
  strategy: Remove flaky or over-broad snapshot artifacts and narrow inputs to deterministic seams.
relatedRecipes:
  - test-first-characterization
  - legacy-seams-and-dependency-breaking
  - jquery-to-vanilla
---

# Golden Master and Approval Testing for Legacy Code

## Summary

Legacy modules often have no written specification and no unit tests. Golden
Master (approval) testing pins the **current** observable output (rendered
HTML, JSON payloads, CLI stdout, SQL strings, CSV exports) across a curated set
of representative inputs so you can detect unintended behavior changes during
refactoring. This feeds the **`T-001` characterization-test gate directly**.

## When to Use

- No reliable spec exists, but current behavior must be preserved during an upgrade or refactor.
- You need fast safety coverage (`T-001`) before editing high-risk legacy files.

## Steps

1. Identify a deterministic boundary using `suggest_seams` (stub clocks, random IDs, UUIDs, and live network/DB calls).
2. Feed representative inputs (happy paths, empty values, boundary numbers, malformed inputs, permissions) through the unchanged legacy code.
3. Save the normalized output as a checked-in approved baseline file (strip volatile timestamps/tokens).
4. During migration, run tests comparing new output against the approved baseline; inspect every diff carefully to distinguish accidental regressions from intentional changes.
5. Once the module is migrated and understood, supplement or replace coarse snapshots with focused unit/contract tests.

## Validation

Confirm the test suite fails when output changes intentionally and passes deterministically across repeated runs without live external dependencies.

## Rollback

If a baseline snapshot produces noisy diffs, isolate the volatile field (clock/ID/ordering) behind a seam rather than disabling the test.

## Research

- [ApprovalTests Documentation](https://approvaltests.com/) - checked 2026-12-30 (canonical approval / golden-master testing reference)
