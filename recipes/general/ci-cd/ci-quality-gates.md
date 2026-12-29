---
id: ci-quality-gates
title: Automated CI Quality Gates
description: Configure reproducible automated checks for syntax linting, static analysis, typechecks, tests, and dependency audits.
ecosystem: general
category: ci-cd
risk: low
status: stable
requiresTests: false
tags:
  - ci-cd
  - automation
  - testing
applicability:
  indicators:
    - no-ci-detected
    - ecosystems
validation:
  commands:
    - git status -s
rollback:
  strategy: Adjust non-blocking experimental checks to warnings until legacy baseline errors are cleared.
relatedRecipes:
  - verification-before-completion
  - git-branch-and-release-hygiene
---

# Automated CI Quality Gates

## Summary

Automate consistent build, syntax, lint, security, and test gates on every branch and pull request.

## When to Use

- Repositories missing CI configuration or relying on manual local verification.

## Steps

1. Pin runtime versions and run exact install commands (`--frozen-lockfile`, `composer install --no-interaction`).
2. Run fast fail gates first: syntax check (`php -l`, `tsc --noEmit`, `ruff`, etc.), formatter, and static checks.
3. Run unit and integration test suites cleanly without external secret dependencies where mocked.
4. Exclude build outputs, local logs, and temporary files from workspace dirtiness checks.

## Validation

Run every configured CI command locally and verify clean workflow execution on a test branch.

## Rollback

Disable individual flaky checks temporarily while fixing root causes without removing syntax or security gates.
