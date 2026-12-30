---
id: laravel-legacy-to-11
title: Upgrade Legacy Laravel Toward Laravel 11
description: Upgrade a legacy Laravel application step by step toward Laravel 11 (noting Laravel 11 EOL and continuation to 12/13).
ecosystem: php
category: framework
risk: high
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
  versionRange: "<11.0"
target:
  name: laravel/framework
  versionRange: "11.x"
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
  strategy: Revert the failing major-version hop commit, restore composer.json/composer.lock, and roll back any applied migrations.
relatedRecipes:
  - php-7-4-to-8-3
  - php-composer-vendor-cleanup
---

# Upgrade Legacy Laravel Toward Laravel 11

> **EOL Warning:** Laravel `11` reached end of life (EOL) on **`2026-03-12`**, and Laravel `12` reaches EOL on **`2027-02-24`**. Do **not** treat Laravel 11 as a final target — use it as a hop toward Laravel `13` (EOL **`2028-03-17`**).
> Source (checked 2026-12-30): [endoflife.date — Laravel](https://endoflife.date/laravel).
> **PHP Runtime Prerequisite:** Verify PHP runtime compatibility before each major Laravel hop (see [`php-7-4-to-8-3`](../runtime/php-7-4-to-8-3.md)).

## Summary

Laravel releases major versions annually with breaking changes across PHP
requirements, middleware/bootstrap structure, config files, and third-party
packages. Upgrade **one major version at a time** rather than jumping directly
from legacy Laravel (for example 8/9/10) to 11+, validating Composer
constraints, migrations, and HTTP/queue smoke tests after every hop.

## When to Use

- `composer.json` depends on `laravel/framework` older than `11.0`.
- The codebase needs a structured major-by-major upgrade path (continuing to Laravel 12/13 after 11).

## Pre-checks

- Confirm tests pass (`php artisan test` or `vendor/bin/phpunit`) and record the baseline.
- Audit PHP version compatibility (`php -v`) and Composer `require` packages for each target Laravel major.
- Note that Laravel 11 introduces a streamlined skeleton (`bootstrap/app.php`), **but existing applications are not required to adopt the new skeleton during upgrade** — upgrade dependencies and breaking changes first.
- Back up the database before testing migrations.
- Create a migration branch and baseline tag.

## Risks

- Jumping multiple major versions in one diff breaks Composer resolution and hides which upgrade guide caused a failure.
- Laravel 11 itself is EOL (`2026-03-12`); stopping at 11 leaves the application unsupported.
- Third-party Composer packages frequently block major bumps until updated or replaced.
- Database/schema changes (such as `doctrine/dbal` removal for column modifications in Laravel 11 and float/integer column changes) can affect migrations.

## Migration Steps

1. Pin a clean branch and baseline tag, and verify PHP meets the next major version's minimum requirement (`php-7-4-to-8-3` if still on PHP 7.x).
   - Validation: `git status` is clean and `php -v` matches the target hop.
   - Exit criteria: Baseline tests pass and rollback tag exists.
2. Upgrade **one major version at a time** up to Laravel `10.x`, following each official Laravel upgrade guide and updating companion packages in `composer.json`.
   - Validation: `composer update`, `php artisan test`, and `php artisan route:list` pass after each major hop.
   - Exit criteria: Application runs cleanly on Laravel `10.x`.
3. Upgrade Laravel `10.x → 11.x` per the official Laravel 11 Upgrade Guide (keep existing `app/Http/Kernel.php` and config files initially to minimize diff; handle migration/casting/SQLite/Carbon changes).
   - Validation: `composer validate`, `php artisan migrate --pretend`, `php artisan test` exit `0`.
   - Exit criteria: Application boots and passes tests and staging smoke checks on Laravel `11.x`.
4. Continue onward to Laravel `12.x` (EOL `2027-02-24`) and **`13.x`** (EOL `2028-03-17`) in separate follow-up tickets so the project lands on a supported release.
   - Validation: Track follow-up tickets in `.migratemate/tasks.md`.
   - Exit criteria: Supported target version is scheduled or completed.

## Validation

- Run `php artisan test` and `php artisan route:list`.
- Run `composer validate` and check `php artisan migrate --pretend`.
- Smoke-test authentication, queues, scheduled commands, and database migrations in staging.

## Rollback

Revert only the failing major-hop commit (`composer.json`, `composer.lock`,
and guide-specific edits) and restore the database backup if schema migrations
ran.

## Research

- [Laravel 11.x Upgrade Guide](https://laravel.com/docs/11.x/upgrade) - checked 2026-12-30 (official Laravel 10→11 upgrade steps and optional skeleton changes)
- [endoflife.date — Laravel](https://endoflife.date/laravel) - checked 2026-12-30 (Laravel 11 EOL `2026-03-12`, 12 EOL `2027-02-24`, 13 EOL `2028-03-17`)
