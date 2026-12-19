---
id: known-issues-register
title: Create a Known Issues Register
description: Track existing legacy bugs separately from migration regressions during a migration.
ecosystem: javascript
category: practice
risk: low
status: stable
requiresTests: false
tags:
  - practice
  - known-issues
  - documentation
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
    - CHANGELOG
    - KNOWN_ISSUES
validation:
  commands:
    - npm test
rollback:
  strategy: Remove the known issues register file from the migration branch.
relatedRecipes:
  - add-characterization-tests
  - migration-readiness-checklist
---

# Create a Known Issues Register

## Summary

A known issues register separates existing legacy bugs from bugs introduced
during migration. This keeps migration safety decisions clear and prevents
old bugs from blocking every migration step.

## Purpose

- Record current bugs before migration starts.
- Distinguish existing behavior from migration regressions.
- Help reviewers understand why some tests capture odd behavior.
- Give the team a place to track new regressions during each step.

## Template

```markdown
# Known Issues Register

## Existing Bugs

| ID | Area | Current Behavior | Expected Behavior | Severity | Migration Action |
|---|---|---|---|---|---|
| BUG-001 | TBD | TBD | TBD | TBD | Preserve until post-migration |

## Migration Regressions

| ID | Step | Behavior Before | Behavior After | Status |
|---|---|---|---|---|
```

## How to Use

1. Create `.migratemate/known-issues.md` or add a file to the migration branch.
2. Add each existing bug with an ID, area, current behavior, and severity.
3. Use characterization tests to preserve current behavior for each bug.
4. Add a row to the Migration Regressions table when a migration step changes behavior.
5. Review the register before each step merge and after each validation run.
6. Close regression rows only after a fix is verified or the change is reverted.

## Validation

- Confirm every known bug has a unique ID and an owner.
- Confirm each row has a migration action: preserve, fix, or accept.
- Review the register during the migration plan review.
