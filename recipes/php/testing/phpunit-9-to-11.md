---
id: phpunit-9-to-11
title: Upgrade PHPUnit 9 to PHPUnit 11
description: Upgrade PHPUnit 9 test suites through PHPUnit 10 to PHPUnit 11, updating XML config, PHP 8 attributes, and strict metadata.
ecosystem: php
category: testing
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - php
  - phpunit
  - testing
  - upgrade
source:
  name: phpunit/phpunit
  versionRange: "9.x"
target:
  name: phpunit/phpunit
  versionRange: "11.x"
applicability:
  files:
    - composer.json
    - phpunit.xml
    - phpunit.xml.dist
  packageDevDependencies:
    - "phpunit/phpunit"
  indicators:
    - "phpunit/phpunit"
validation:
  commands:
    - vendor/bin/phpunit
rollback:
  strategy: Revert PHPUnit version, phpunit.xml migration, and attribute commits back to the prior major baseline.
relatedRecipes:
  - php-7-4-to-8-3
  - php-8-3-to-8-4
---

# Upgrade PHPUnit 9 to PHPUnit 11

## Summary

PHPUnit 10 and 11 modernize configuration XML schema, drop legacy docblock
annotations in favor of PHP 8 attributes (`#[DataProvider]`, `#[Test]`), and
require modern PHP (`8.2+` for PHPUnit 11). Upgrade hop by hop (`9 → 10 → 11`)
using `vendor/bin/phpunit --migrate-configuration` on each hop.

## When to Use

- `composer.json` requires `phpunit/phpunit` `9.x`.

## Pre-checks

- Confirm baseline tests pass and record test count.
- Verify PHP runtime is `8.2+` (see `php-7-4-to-8-3` / `php-8-3-to-8-4`).

## Risks

- Data providers in PHPUnit 10+ must be `public static` methods.
- Removed assertions/mock helpers (`withConsecutive()`, legacy `expectDeprecation()`) break tests until rewritten.

## Migration Steps

1. Record baseline test count on PHPUnit `9.x`.
   - Validation: `vendor/bin/phpunit` passes with count recorded.
   - Exit criteria: Baseline captured.
2. Upgrade to PHPUnit `10.x`, run `vendor/bin/phpunit --migrate-configuration`, convert data providers to `static`, and fix removed assertions.
   - Validation: `vendor/bin/phpunit` passes on `10.x`.
   - Exit criteria: Zero PHPUnit 10 errors or dropped tests.
3. Upgrade to PHPUnit `11.x`, re-run `--migrate-configuration`, and migrate docblock annotations (`@dataProvider`, `@test`) to PHP 8 attributes (`#[DataProvider]`, `#[Test]`).
   - Validation: `vendor/bin/phpunit` passes on `11.x` with matching test count.
   - Exit criteria: Clean PHPUnit 11 run with zero deprecation notices.

## Validation

- Confirm executed test count matches or exceeds baseline on `vendor/bin/phpunit`.

## Rollback

Revert only the failing major-hop commit (`composer.json`, `composer.lock`,
`phpunit.xml`, and test edits).

## Research

- [PHPUnit 11.5 Documentation](https://docs.phpunit.de/en/11.5/) - checked 2026-12-30 (official PHPUnit 11 requirements, attributes, and configuration migration)
