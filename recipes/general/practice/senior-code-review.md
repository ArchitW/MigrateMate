---
id: senior-code-review
title: Senior Engineering Code Review
description: Audit changes for structural boundaries, state and data flow, security hazards, performance traps, error handling, and test completeness.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: false
tags:
  - code-review
  - quality
  - architecture
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff
rollback:
  strategy: Address critical and high findings before merging any change.
relatedRecipes:
  - security-hardening-baseline
  - code-simplification-and-cleanup
---

# Senior Engineering Code Review

## Summary

Review every diff systematically across correctness, security, architecture, performance, and maintainability, prioritized from Critical to Minor.

## When to Use

- Before merging any feature, migration step, or security patch.
- When onboarding onto an unfamiliar or legacy codebase.

## Steps

1. Check correctness and edge cases: nulls, empty collections, error paths, race conditions, and off-by-one boundaries.
2. Check security: injection vectors, missing auth checks or missing `exit;` after redirects, XSS escaping, and secret exposure.
3. Check structure and boundaries: duplicated logic, deep nesting, leaky abstractions, and dead or backup files.
4. Check tests: verify critical error paths and failure modes are covered, not only mocked happy paths.
5. Report findings with exact file paths, line references, risk severity, and concrete remediation steps.

## Validation

Confirm all critical and high findings are resolved and re-tested.

## Rollback

Hold merge or revert commits introducing unreviewed critical regressions.
