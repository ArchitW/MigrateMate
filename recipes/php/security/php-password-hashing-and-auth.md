---
id: php-password-hashing-and-auth
title: Secure PHP Authentication Redirects and Password Storage
description: Enforce exit after auth redirects, remove hardcoded passwords, and migrate plaintext comparisons to password_hash and password_verify.
ecosystem: php
category: security
risk: critical
status: stable
requiresTests: true
tags:
  - php
  - security
  - authentication
  - passwords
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
  strategy: Support dual verification (rehash on login) during migration from legacy password rows to password_hash digests.
relatedRecipes:
  - php-pdo-prepared-statements
  - security-hardening-baseline
---

# Secure PHP Authentication Redirects and Password Storage

## Summary

Fix critical authentication bypasses caused by missing `exit;` after `header("Location: ...")` redirects, eliminate hardcoded password resets, and upgrade plaintext passwords to `password_hash()`.

## When to Use

- PHP scripts checking `$_SESSION` auth state and calling `header("Location: ...")` without terminating execution.
- Legacy login or password-reset scripts storing plaintext passwords or hardcoded secret literals.

## Steps

1. Audit every `header("Location: ...")` auth guard and add immediate `exit;` (or extract one shared `requireAuthenticatedSession()` guard).
2. Remove all hardcoded passwords or default reset strings and rotate any exposed credentials immediately.
3. Replace plaintext `passwd = ?` queries with email/username lookup followed by `password_verify($inputPassword, $storedHash)`.
4. Store new and updated passwords using `password_hash($password, PASSWORD_DEFAULT)` and regenerate session IDs with `session_regenerate_id(true)` on login.
5. Verify redirect termination and hash checks with offline mocked session and auth unit tests.

## Validation

Run `php -l` and unit tests confirming unauthenticated requests halt immediately after redirect headers and legacy/modern passwords behave safely.

## Rollback

Keep temporary hash-migration compatibility in the verification helper while rotating stored user passwords incrementally.
