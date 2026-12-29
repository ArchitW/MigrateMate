---
id: modernization-exit-criteria
title: Modernization Exit Criteria and Clean Completion
description: Define explicit measurable completion criteria, metric thresholds, and post-migration cleanup rules so initiatives terminate cleanly.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: false
tags:
  - migration
  - planning
  - verification
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git status -s
rollback:
  strategy: Reopen affected tickets with updated failure metrics if post-cutover verification reveals gaps.
relatedRecipes:
  - verification-before-completion
  - strangler-fig-and-phased-rollout
---

# Modernization Exit Criteria and Clean Completion

## Summary

Prevent endless migrations by defining objective finish lines, measurable metric targets, and post-cutover cleanup tasks upfront.

## When to Use

- Planning multi-ticket migrations, dependency upgrades, or legacy system retirements.

## Steps

1. Classify the real driver of each migration step (security, stability, performance, or technical debt).
2. Attach concrete numeric exit criteria to every ticket (e.g., 0 unguarded redirects, 0 SQL concatenation sites, baseline tests green).
3. Schedule an explicit post-migration cleanup ticket to remove dead shims, archived vendor copies, and stale backup scripts.
4. Run checkpoint verification against baseline metrics before declaring the migration complete.

## Validation

Confirm all ticket exit criteria are satisfied and zero metrics regressed against baseline.

## Rollback

Keep the workspace checkpoint open and address any unmet exit condition before closing tickets.
