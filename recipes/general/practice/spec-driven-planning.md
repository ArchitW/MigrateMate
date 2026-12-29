---
id: spec-driven-planning
title: Spec-Driven Planning and Task Breakdown
description: Define requirements, constraints, acceptance criteria, and small vertical tasks before writing implementation code.
ecosystem: general
category: practice
risk: low
status: stable
requiresTests: false
tags:
  - planning
  - architecture
  - requirements
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git status -s
rollback:
  strategy: Revise or discard the written specification before editing code.
relatedRecipes:
  - incremental-change-delivery
  - architecture-decision-records
---

# Spec-Driven Planning and Task Breakdown

## Summary

Clarify goals, non-goals, interfaces, edge cases, and verification criteria before touching code.

## When to Use

- Multi-file changes, migrations, or ambiguous feature requests.
- Repositories with limited test coverage or hidden runtime assumptions.

## Steps

1. State the exact problem, target user workflow, and explicit non-goals.
2. Identify hard constraints such as disconnected databases, version ceilings, or public API stability.
3. Inspect existing boundaries and files before proposing new abstractions.
4. Break the work into small, ordered vertical slices that each deliver verifiable progress.
5. Define the exact test and check command that proves each slice is complete.

## Validation

Confirm every step maps to a concrete file target and verification command before editing.

## Rollback

Update the plan document if an assumption fails during discovery.
