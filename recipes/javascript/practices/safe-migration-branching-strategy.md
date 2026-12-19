---
id: safe-migration-branching-strategy
title: Safe Migration Branching Strategy
description: Use a migration branch, small commits, and per-step pull requests to keep migrations reversible.
ecosystem: javascript
category: practice
risk: low
status: stable
requiresTests: false
tags:
  - practice
  - branching
  - git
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
    - .gitignore
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Reset the migration branch to the pre-migration tag or revert the step commit.
relatedRecipes:
  - known-issues-register
  - migration-readiness-checklist
---

# Safe Migration Branching Strategy

## Summary

A safe migration uses one long-lived migration branch, small step commits,
and a pull request for each logical step. Each step can be reviewed, tested,
and reverted without losing earlier progress.

## Strategy

- Create a migration branch from `main`.
- Each migration step is one commit or a small group of related commits.
- Open a pull request for review for each logical step.
- Merge only after validation passes and the known issues register is checked.
- Tag the pre-migration state for easy rollback.
- Keep the migration branch updated with `main` by rebase or merge.

## Branching Model

```text
main
  |
  +-- tag: pre-migration
  |
  +-- migration/node18 (long-lived migration branch)
        |
        +-- step/01-safety-baseline
        +-- step/02-node-runtime
        +-- step/03-deprecated-libraries
```

- Use one branch per migration effort.
- Use step branches or commits for each plan step.
- Keep step changes focused on one category from the migration plan.
- Do not mix behavior changes with migration changes.

## Merge Strategy

1. Keep the migration branch current with `main` before each step review.
2. Rebase or merge `main` into the migration branch at least once per week.
3. Review each step pull request with the validation output attached.
4. Squash or merge step commits only after all validation commands pass.
5. Merge the migration branch to `main` after the final validation step.
6. Remove the pre-migration tag only after the release is stable.

## Rollback Procedure

1. Revert the step commit with `git revert <commit>` when one step is bad.
2. If many steps fail, reset the migration branch to the pre-migration tag.
3. Deploy the previous release artifact if rollback happens after a release.
4. Record the rollback reason in the known issues register.
5. Re-run baseline tests before starting the step again.

## Validation

- Confirm the migration branch is based on the tagged pre-migration state.
- Confirm each step has a validation result before merge.
- Confirm the rollback command works on a test branch.
