---
id: laravel-11-to-13
title: Upgrade Laravel 11 to Laravel 13
description: Continue from EOL Laravel 11 through Laravel 12 (EOL 2027-02-24) to supported Laravel 13 (EOL 2028-03-17), one major hop at a time.
ecosystem: php
category: framework
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - php
  - laravel
  - framework
  - upgrade
source:
  name: laravel/framework
  versionRange: "11.x"
target:
  name: laravel/framework
  versionRange: "13.x"
applicability:
  files:
    - composer.json
    - artisan
  packageDependencies:
    - "laravel/framework"
  indicators:
    - "laravel/framework"
    - "artisan"
validation:
  commands:
    - php artisan test
rollback:
  strategy: Revert the failing major hop commit (12→13 or 11→12) and restore composer.lock.
relatedRecipes:
  - laravel-legacy-to-11
  - php-8-3-to-8-4
---

# Upgrade Laravel 11 to Laravel 13

> **EOL Notice:** Laravel `11` reached EOL on **`2026-03-12`**, and Laravel `12` reaches EOL on **`2027-02-24`**. Target **Laravel `13`** (EOL **`2028-03-17`**).
> Source (checked 2026-12-30): [endoflife.date — Laravel](https://endoflife.date/laravel).

## Summary

Complete the Laravel upgrade path started by [`laravel-legacy-to-11`](laravel-legacy-to-11.md)
by hopping cleanly **`11.x → 12.x → 13.x`**, checking PHP version requirements
and third-party packages at each hop.

## When to Use

- `composer.json` pins `laravel/framework` `11.x` or `12.x`.

## Pre-checks

- Confirm baseline `php artisan test` passes on Laravel `11.x`.
- Verify PHP runtime meets Laravel `13` minimum requirements (see `php-8-3-to-8-4`).
- Audit third-party Composer packages for Laravel `12` and `13` support.

## Risks

- Skipping `12.x` in one diff blurs breaking dependency conflicts across two major versions.
- Outdated packages lacking `illuminate/*` `^13.0` constraints block `composer update`.

## Migration Steps

1. Hop `11.x → 12.x`: update `composer.json`, follow official Laravel 12 upgrade notes, and run `php artisan test`.
   - Validation: `composer validate && php artisan test` exits `0`.
   - Exit criteria: Clean Laravel `12.x` baseline committed.
2. Hop `12.x → 13.x`: update `composer.json`, follow the official Laravel 13 upgrade guide, verify migrations with `php artisan migrate --pretend`, and run full tests plus staging smoke checks.
   - Validation: `composer validate && php artisan migrate --pretend && php artisan test` exits `0`.
   - Exit criteria: Production/staging runs cleanly on Laravel `13.x`.

## Validation

- Run `php artisan test`, `php artisan route:list`, and `php artisan migrate --pretend`.

## Rollback

Revert the failing major-hop commit (`composer.json`, `composer.lock`, and
guide-specific edits) and restore the database backup if migrations ran.

## Research

- [Laravel 13.x Upgrade Guide](https://laravel.com/docs/13.x/upgrade) - checked 2026-12-30 (official Laravel 12→13 upgrade instructions)
- [endoflife.date — Laravel](https://endoflife.date/laravel) - checked 2026-12-30 (Laravel `11` EOL `2026-03-12`, `12` EOL `2027-02-24`, `13` EOL `2028-03-17`)
