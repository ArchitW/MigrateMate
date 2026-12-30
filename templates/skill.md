---
id: {{skillId}}
title: {{title}}
description: {{description}}
ecosystem: {{ecosystem}}
category: {{category}}
risk: {{risk}}
status: draft
requiresTests: true
# verifiedAt: "<iso-date>" # Optional: quoted ISO date of last human verification of the Research section.
tags:
  - {{dependencySlug}}
  - migration
source:
  name: {{dependency}}
  versionRange: "{{versionRange}}"
target:
  name: {{targetName}}
  versionRange: "{{targetVersionRange}}"
applicability:
  files:
    - {{manifest}}
  packageDependencies:
    - {{dependency}}
  indicators: []
validation:
  commands:
    - {{validationCommand}}
rollback:
  strategy: Revert dependency and source changes for the {{dependency}} migration.
relatedRecipes: []
---

# {{title}}

## Summary

<!-- Describe what changes, what breaks, and the final target state. Write from verified sources only. -->

## When to Use

<!-- List the dependency versions, files, and call sites where this skill applies. -->

## Pre-checks

<!-- List checks to run before the migration: tests, backups, current usage search, and branch setup. -->

## Research

<!-- REQUIRED: do live research before you write this skill. Do not use your own memory for migrations or version facts. Search official documentation, release notes, and migration guides. List each source with its URL and the date you checked it. -->

- [Source title](https://example.com/replace-with-real-source) - checked YYYY-MM-DD

## Migration Steps

1. <!-- Step 1 -->
2. <!-- Step 2 -->
3. <!-- Step 3 -->

## Validation

<!-- List commands and checks that prove the migration works. -->

## Rollback

<!-- Describe how to undo the change and restore the previous state. -->
