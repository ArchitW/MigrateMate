---
id: migration-readiness-checklist
title: Migration Readiness Checklist
description: Review tests, dependencies, runtime, CI/CD, team, and documentation before a migration starts.
ecosystem: javascript
category: practice
risk: low
status: stable
requiresTests: false
tags:
  - practice
  - checklist
  - readiness
source:
  name: legacy-process
  versionRange: "*"
target:
  name: migration-process
  versionRange: "*"
applicability:
  files:
    - package.json
  indicators:
    - README
validation:
  commands:
    - npm test
rollback:
  strategy: Remove the completed checklist from the migration branch if needed.
relatedRecipes:
  - add-characterization-tests
  - known-issues-register
---

# Migration Readiness Checklist

## Summary

Use this checklist before the first migration step. It shows whether the
project has enough tests, tooling, and ownership to migrate safely.

## Purpose

- Confirm the test baseline exists and runs in CI.
- Confirm dependencies and runtime support the target version.
- Confirm the team has an owner and a rollback plan.
- Confirm documentation and the known issues register exist.

## Checklist

### Tests

- [ ] A test baseline exists and passes on the current code.
- [ ] Critical user flows have characterization tests.
- [ ] Coverage meets the agreed threshold or the gap is recorded.
- [ ] CI runs tests on every change.

### Dependencies

- [ ] No deprecated packages are required for the migration.
- [ ] Critical dependencies support the target runtime version.
- [ ] Native modules have prebuilt binaries or build steps for the target.
- [ ] The lockfile is committed and reproducible.

### Runtime

- [ ] The target runtime version is supported and available.
- [ ] Local development uses the target version.
- [ ] A Docker image or base image exists for the target version.
- [ ] Environment variables and configuration are documented.

### CI/CD

- [ ] A CI pipeline exists and can run tests.
- [ ] The pipeline can build the application.
- [ ] The pipeline can deploy to a staging environment.
- [ ] CI cache and runtime settings are ready to update.

### Team

- [ ] A migration owner is assigned.
- [ ] Reviewers know the migration plan and known issues register.
- [ ] The rollback plan is reviewed.
- [ ] Deployment windows and freeze periods are agreed.

### Documentation

- [ ] The known issues register is created.
- [ ] The migration plan is reviewed.
- [ ] Setup and run instructions are current.
- [ ] Release notes and changelog process are understood.

## How to Use

1. Copy this checklist into the migration tracking issue or branch notes.
2. Mark each item after checking the evidence.
3. Record open gaps in the known issues register.
4. Do not start high-risk steps until tests and rollback are ready.

## Validation

- Review every unchecked item with the migration owner.
- Confirm each open gap has an owner and a target step.
