---
id: api-boundary-design
title: API and Module Boundary Design
description: Design narrow, predictable module and service interfaces with explicit error contracts and zero hidden global state.
ecosystem: general
category: architecture
risk: low
status: stable
requiresTests: true
tags:
  - architecture
  - api-design
  - interfaces
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Keep thin wrappers around legacy call sites while migrating boundaries incrementally.
relatedRecipes:
  - legacy-deprecation-and-migration
  - architecture-decision-records
---

# API and Module Boundary Design

## Summary

Establish clean module boundaries so persistence, transport, authentication, and business rules can evolve and be tested independently.

## When to Use

- Decoupling legacy page scripts from direct global database connections.
- Designing public endpoints, service contracts, or internal helper libraries.

## Steps

1. Separate transport handling (HTTP request/session parsing) from business logic and data access.
2. Pass explicit parameters or lightweight dependencies instead of mutating superglobals or singletons deep in helpers.
3. Standardize return values and explicit error reporting across callers.
4. Keep interfaces small and consistent across similar operations.

## Validation

Test boundary modules in isolation using deterministic fakes before connecting live integrations.

## Rollback

Delegate through the legacy entrypoints while keeping new interfaces intact for caller-by-caller cutover.
