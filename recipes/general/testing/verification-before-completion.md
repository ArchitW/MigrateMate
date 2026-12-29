---
id: verification-before-completion
title: Verification Before Completion
description: Require fresh syntax, lint, typecheck, build, and test execution evidence after the final edit before claiming completion.
ecosystem: general
category: testing
risk: low
status: stable
requiresTests: false
tags:
  - verification
  - testing
  - quality
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git status -s
rollback:
  strategy: Keep changes unmerged until every required verification command exits zero.
relatedRecipes:
  - ci-quality-gates
  - incremental-change-delivery
---

# Verification Before Completion

## Summary

Never report a fix or migration as complete based on earlier test runs, assumptions, or syntax inspection alone.

## When to Use

- Before finishing any task, commit, PR, or migration milestone.

## Steps

1. Review `git status` and `git diff` to verify scope and ensure no unintended files or secrets are staged.
2. Run all relevant project checks after the final edit (syntax lint, static analysis, typecheck, build, unit and integration tests).
3. Record exact command results, counts, skipped checks, and offline limitations honestly.
4. Fix every reported error and re-run the full verification suite cleanly.

## Validation

Every claimed check must come from a command run after the last edit with zero unaddressed failures.

## Rollback

Revert or fix failing edits immediately if verification fails.
