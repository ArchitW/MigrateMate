---
id: php-pdo-prepared-statements
title: Replace Concatenated PHP SQL Queries with Prepared Statements
description: Eliminate SQL injection by migrating concatenated queries to PDO prepared statements behind a testable database wrapper.
ecosystem: php
category: security
risk: critical
status: stable
requiresTests: true
tags:
  - php
  - security
  - sql-injection
  - pdo
applicability:
  files:
    - composer.json
  indicators:
    - php
    - composer
validation:
  commands:
    - find . -maxdepth 3 -name "*.php" -not -path "./vendor/*" -exec php -l {} +
rollback:
  strategy: Delegate individual queries back to the legacy adapter function while preserving parameterized bindings on migrated routes.
relatedRecipes:
  - php-password-hashing-and-auth
  - security-hardening-baseline
---

# Replace Concatenated PHP SQL Queries with Prepared Statements

## Summary

Eliminate SQL injection by moving string-concatenated queries into bound prepared statements via a small testable database wrapper seam.

## When to Use

- PHP scripts interpolating `$_GET`, `$_POST`, `$_SESSION`, or variables directly inside SQL strings.
- Codebases without a live database connection during refactoring, where a fake PDO/statement seam enables unit testing offline.

## Steps

1. Locate all SQL query strings containing string concatenation or variable interpolation across entry scripts and includes.
2. Introduce a narrow query helper accepting `(PDO $pdo, string $sql, array $params)` or equivalent prepared wrapper.
3. Replace concatenated parameters (`$_GET['id']`, `$_POST['user']`, `$_SESSION['login_id']`) with `?` or `:name` placeholders.
4. Test query SQL text, bound parameter arrays, and empty/malformed inputs against an in-memory SQLite PDO or fake PDO stub when the real DB is disconnected.

## Validation

Verify `php -l` passes on edited scripts and unit tests confirm parameterized placeholders and bound arguments without string interpolation.

## Rollback

Revert affected query callers per file while keeping the database helper seam in place.
