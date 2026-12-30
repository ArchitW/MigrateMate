---
id: php-legacy-to-8x-runtime
title: Audit and Upgrade Legacy PHP 5.x/7.x Toward PHP 8.x
description: Assess legacy PHP syntax, Composer version constraints, removed functions, and runtime extensions for PHP 8.x migration.
ecosystem: php
category: runtime
risk: high
status: stable
requiresTests: true
tags:
  - php
  - runtime
  - composer
source:
  name: php
  versionRange: "<8.0"
target:
  name: php
  versionRange: "8.x"
applicability:
  files:
    - composer.json
  indicators:
    - php
validation:
  commands:
    - find . -maxdepth 3 -name "*.php" -not -path "./vendor/*" -exec php -l {} +
rollback:
  strategy: Restore previous composer.json PHP constraint and compatibility polyfills if a runtime change breaks callers.
relatedRecipes:
  - php-composer-vendor-cleanup
  - php-pdo-prepared-statements
---

# Audit and Upgrade Legacy PHP 5.x/7.x Toward PHP 8.x

> **EOL Warning:** Do not treat PHP 8.1 or PHP 8.2 as a final migration target. PHP 8.1 reached end of life (EOL) on 2025-12-31, and PHP 8.2 reaches EOL on 2026-12-31. Continue to PHP 8.3 (security-only through 2027) or PHP 8.4 (security support through 2028-12-31).
> Source (checked 2026-12-30): [PHP Supported Versions](https://www.php.net/supported-versions.php).

## Summary

Audit PHP 5.x and 7.x codebases for removed extensions (`mysql_*`), magic-quote assumptions, dynamic property deprecation, and mismatched Composer package constraints before changing the runtime version.

## When to Use

- Projects specifying `php >=5.2`, `5.6`, or `7.x` in `composer.json`.
- Legacy PHP repositories mixing old bundled libraries with modern dependencies (such as recent `stripe/stripe-php` releases).

## Steps

1. Run `php -l` syntax checks across all non-vendored application `.php` files to establish a baseline.
2. Audit usage of removed APIs (`mysql_*`, `ereg*`, `each()`, `create_function()`, unparenthesized ternary chains, uninitialized array keys).
3. Compare `composer.json` PHP constraint against every required package's minimum PHP requirement.
4. Separate authentication, database, and mail helpers cleanly so compatibility fixes can be tested offline before runtime cutover.
5. Bump target PHP constraint step by step (`5.x -> 7.4 -> 8.2+`) with syntax, static analysis, and regression checks at each step.

## Validation

Run `php -l` across application files and verify Composer constraint resolution cleanly.

## Rollback

Revert `composer.json` and compatibility edits for the failing module cleanly.
