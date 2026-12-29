---
id: php-output-escaping-and-xss
title: Escape Untrusted Output to Prevent XSS in Legacy PHP
description: Sanitize dynamic HTML, attribute, and query outputs with htmlspecialchars and remove error suppression on template variables.
ecosystem: php
category: security
risk: high
status: stable
requiresTests: true
tags:
  - php
  - security
  - xss
  - escaping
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
  strategy: Keep escaping helper functions centralized so context-specific adjustments happen in one shared helper.
relatedRecipes:
  - security-hardening-baseline
  - php-pdo-prepared-statements
---

# Escape Untrusted Output to Prevent XSS in Legacy PHP

## Summary

Introduce strict output encoding for all user-supplied, session, and database strings rendered inside HTML pages and form attributes.

## When to Use

- Legacy PHP templates directly echoing `$_GET`, `$_POST`, database columns, or `@$var` suppressed variables.

## Steps

1. Add one shared escaping helper `e(?string $value): string` wrapping `htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')`.
2. Wrap all HTML body and attribute echoes rendering database values, request inputs, or filenames with `e(...)`.
3. Replace URL parameter interpolation with `rawurlencode(...)` and attribute-safe escaping.
4. Remove `@` error suppression on template variables by initializing defaults explicitly.

## Validation

Run `php -l` and unit tests confirming script tags, quotes, and special characters render harmlessly as escaped entities.

## Rollback

Revert affected template echoes per file while leaving the escaping helper available.
