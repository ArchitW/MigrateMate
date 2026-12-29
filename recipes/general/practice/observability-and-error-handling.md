---
id: observability-and-error-handling
title: Explicit Error Handling and Safe Observability
description: Replace silent error suppression and unstructured root logs with explicit error handling and safe telemetry.
ecosystem: general
category: practice
risk: medium
status: stable
requiresTests: true
tags:
  - observability
  - error-handling
  - logging
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff
rollback:
  strategy: Adjust log verbosity or fallback handler rules without suppressing failures silently.
relatedRecipes:
  - security-hardening-baseline
  - systematic-root-cause-debugging
---

# Explicit Error Handling and Safe Observability

## Summary

Make failures visible to operators safely without leaking stack traces, queries, or credentials to end users or public logs.

## When to Use

- Codebases using error suppression operators, empty `catch` blocks, or `error_log` files inside public webroots.

## Steps

1. Remove silent error suppression (`@` in PHP or empty catch blocks) from I/O, auth, and database operations.
2. Log structured error context outside public webroots and redact passwords, tokens, and session identifiers.
3. Return generic safe error messages to clients while preserving correlation IDs or diagnostic codes internally.
4. Fail explicitly when required configuration or connections are missing instead of proceeding in a half-initialized state.

## Validation

Exercise unhappy error paths in tests and confirm safe error handling without secret leakage.

## Rollback

Restore previous handler paths while keeping credential redaction active.
