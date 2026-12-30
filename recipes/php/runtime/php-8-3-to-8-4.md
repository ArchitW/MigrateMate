---
id: php-8-3-to-8-4
title: Upgrade PHP 8.3 to PHP 8.4
description: Upgrade a PHP 8.3 codebase to PHP 8.4, focusing on the implicitly nullable parameter deprecation and Composer platform pin updates.
ecosystem: php
category: runtime
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: php
  cycle: "8.4"
tags:
  - php
  - runtime
  - upgrade
source:
  name: php
  versionRange: "8.3"
target:
  name: php
  versionRange: "8.4"
applicability:
  files:
    - composer.json
  indicators:
    - '"php":'
validation:
  commands:
    - find . -maxdepth 3 -name "*.php" -not -path "./vendor/*" -exec php -l {} +
rollback:
  strategy: Revert the PHP 8.4 runtime pin and container image back to PHP 8.3.
relatedRecipes:
  - php-7-4-to-8-3
  - phpunit-9-to-11
---

# Upgrade PHP 8.3 to PHP 8.4

## Summary

PHP `8.3` receives security fixes through `2027-12-31`; PHP `8.4` is supported
through **`2028-12-31`**. The headline breaking deprecation in PHP `8.4` is
**implicitly nullable parameter declarations** (`function f(string $x = null)`
must become `?string $x = null` or `string|null $x = null`).

## When to Use

- Running PHP `8.3` (after completing `php-7-4-to-8-3`).

## Pre-checks

- Confirm tests pass on PHP `8.3`.
- Audit Composer dependencies for PHP `8.4` compatibility (many older vendor libraries emit implicit-nullable deprecations until updated).

## Risks

- Implicitly nullable parameters emit deprecation notices in PHP `8.4` across both app code and outdated `vendor/` packages.
- Mixing syntax fixes with the runtime switch obscures failures; commit parameter fixes separately (Two-Hats discipline).

## Migration Steps

1. Update app method signatures from `T $param = null` to `?T $param = null` (or `T|null $param = null`) — backward compatible with PHP `7.1+`.
   - Validation: `php -l` and existing test suite pass on PHP `8.3`.
   - Exit criteria: Zero implicit-nullable declarations remain in app code.
2. Update Composer dependencies, `require.php` / `config.platform.php`, Docker, and CI to PHP `8.4`.
   - Validation: `php -v` reports `8.4.x`; `composer validate` and full tests pass.
   - Exit criteria: Staging runs cleanly on PHP `8.4`.

## Validation

- Confirm `php -v` reports `8.4.x` and logs show zero app deprecation notices.

## Rollback

Revert the PHP `8.4` runtime-pin commit; explicit nullable `?T` fixes stay safe
on PHP `8.3`.

## Research

- [PHP 8.4 Deprecated Features](https://www.php.net/manual/en/migration84.deprecated.php) - checked 2026-12-30 (official implicit nullable parameter deprecation)
- [PHP Supported Versions](https://www.php.net/supported-versions.php) - checked 2026-12-30 (PHP `8.3` EOL `2027-12-31`, `8.4` EOL `2028-12-31`)
- [endoflife.date — PHP](https://endoflife.date/php) - checked 2026-12-30 (cycle EOL confirmation)
