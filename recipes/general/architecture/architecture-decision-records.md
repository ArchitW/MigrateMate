---
id: architecture-decision-records
title: Architecture Decision Records and Technical Logs
description: Document consequential technical choices, tradeoffs, constraints, and reversal conditions clearly.
ecosystem: general
category: architecture
risk: low
status: stable
requiresTests: false
tags:
  - architecture
  - documentation
  - adr
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git status -s
rollback:
  strategy: Supersede an outdated record with a new dated decision rather than erasing historical rationale.
relatedRecipes:
  - spec-driven-planning
  - legacy-deprecation-and-migration
---

# Architecture Decision Records and Technical Logs

## Summary

Keep a concise written record of architectural decisions, constraints, rejected alternatives, and open questions.

## When to Use

- Major runtime upgrades, dependency consolidation, security architecture shifts, or offline environment workarounds.

## Steps

1. Capture context and non-negotiable constraints (legacy runtime versions, unavailable databases, uptime limits).
2. List considered options with explicit correctness, security, and maintainability tradeoffs.
3. Record the chosen decision, affected files, and exact reversal path.
4. Update or supersede prior records when environment facts change.

## Validation

Confirm decisions match implemented code paths and remain traceable in version control.

## Rollback

Mark superseded records clearly and point readers to the replacement decision entry.
