---
id: git-branch-and-release-hygiene
title: Git Workflow and Release Hygiene
description: Maintain clean commit history, scoped pull requests, ignored artifacts, and pre-release secret checks.
ecosystem: general
category: ci-cd
risk: low
status: stable
requiresTests: false
tags:
  - git
  - release
  - workflow
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git status -s
rollback:
  strategy: Revert the release commit or branch merge cleanly without rewriting shared protected branches.
relatedRecipes:
  - ci-quality-gates
  - verification-before-completion
---

# Git Workflow and Release Hygiene

## Summary

Keep version history reviewable, secret-free, and easy to bisect or revert across branches and releases.

## When to Use

- Preparing migration branches, pull requests, or repository cleanup work.

## Steps

1. Keep backup files, local logs, archives (`*.zip`, `error_log`), and local environment state ignored or untracked.
2. Separate unrelated cleanups, refactors, and behavioral fixes into distinct commits or pull requests.
3. Inspect diffs for accidental credentials, tokens, or vendored dependency bloat before committing.
4. Verify tag/release notes accurately match verified changes and passing checks.

## Validation

Confirm `git status` and diff inspection show only intentional tracked changes and no secrets.

## Rollback

Revert specific scoped commits cleanly rather than rolling back large mixed batches.
