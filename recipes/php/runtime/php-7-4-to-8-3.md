---
id: php-7-4-to-8-3
title: Staged Upgrade PHP 7.4 to PHP 8.3
description: Upgrade a legacy PHP 7.4 codebase to PHP 8.3 in four reversible phases (7.4→8.0, 8.0→8.1, 8.1→8.2, 8.2→8.3) with Two-Hats separation.
ecosystem: php
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: php
  cycle: "8.3"
tags:
  - php
  - runtime
  - upgrade
  - rector
  - phpcompatibility
source:
  name: php
  versionRange: "7.4"
target:
  name: php
  versionRange: "8.3"
applicability:
  files:
    - composer.json
  indicators:
    - '"php":'
    - "rector.php"
validation:
  commands:
    - find . -maxdepth 3 -name "*.php" -not -path "./vendor/*" -exec php -l {} +
rollback:
  strategy: Revert the failing phase commit and restore the previous composer.json platform pin and runtime image.
relatedRecipes:
  - mysql-ext-to-pdo
  - php-legacy-to-8x-runtime
  - php-composer-vendor-cleanup
---

# Staged Upgrade PHP 7.4 to PHP 8.3

> **Urgency & Ordering:** PHP 7.4 reached end of life (EOL) on 2022-11-28, PHP 8.1 reached EOL on 2025-12-31, and PHP 8.2 reaches EOL on 2026-12-31. PHP 8.3 receives security fixes through 2027-12-31.
> **Prerequisite:** Confirm zero `mysql_*` calls remain before starting Phase 1. The `mysql_*` extension was removed in PHP 7.0 — if any calls exist, run [`mysql-ext-to-pdo`](../database/mysql-ext-to-pdo.md) on PHP 5.x **first**.

## Summary

This single recipe upgrades PHP 7.4 to PHP 8.3 across **four ticketable phases**
(`7.4→8.0`, `8.0→8.1`, `8.1→8.2`, `8.2→8.3`). Follow Two-Hats discipline in
every phase: land code compatibility and deprecation fixes in a **separate
commit** before switching the runtime binary or Composer `config.platform.php`
pin.

## When to Use

- `composer.json` targets PHP `7.4` (or `7.x`) and must reach a supported PHP 8.x line.
- The codebase has already eliminated removed PHP 7.0 extensions (especially `mysql_*`).
- You want small, reversible hops with static-analysis gates between each minor version.

## Pre-checks

- Audit `composer.json` `require.php`, `config.platform.php`, and required `ext-*` extensions against target deployment builds.
- Check framework compatibility using your framework's official upgrade guide (do not assume version matrices without verifying them against official docs).
- Confirm zero `mysql_*` calls remain (`rg "mysql_[a-z_]+\("`); if any are found, run `mysql-ext-to-pdo` **first**.
- Establish a baseline `php -l` pass, test-suite run, and `known-issues.md` register.
- Create a migration branch and tag the current PHP 7.4 baseline for rollback.

## Risks

- **7.4 → 8.0:** non-numeric string-to-number comparison semantics changed; `each()` and curly-brace string/array offsets (`$str{0}`) were removed; many internal functions throw `TypeError`/`ValueError` instead of returning `false`/warning.
- **8.0 → 8.1:** passing `null` to non-nullable internal function parameters is deprecated; `mysqli` default error mode changed to `MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT` (throwing `mysqli_sql_exception`); tentative return types apply to built-in interfaces; writing to the entire `$GLOBALS` array is restricted.
- **8.1 → 8.2:** dynamic properties are deprecated (`#[\AllowDynamicProperties]` is only a temporary opt-in — declare properties explicitly); `utf8_encode()`/`utf8_decode()` and `${var}` string interpolation are deprecated.
- **8.2 → 8.3:** comparatively gentle (typed class constants, `#[\Override]`); most effort is clearing residual PHP 8.2 deprecations first.
- Mixing runtime upgrades and behavioral fixes in one diff hides which change caused a failure.

## Migration Steps

### Phase 1: PHP 7.4 → 8.0

1. **Pre-checks:** Confirm PHP 7.4 baseline tests pass, check Composer `ext-*` and `config.platform.php`, and confirm zero `mysql_*` calls remain.
2. **Code fixes (separate commit):** Configure Rector with `Rector\Set\ValueObject\LevelSetList::UP_TO_PHP_80` and scan with `vendor/bin/phpcs --standard=PHPCompatibility --runtime-set testVersion 8.0 .`. Fix `each()`, curly-brace offsets, string-to-number comparisons, and `TypeError`/`ValueError` argument mismatches.
3. **Switch runtime (separate commit):** Update `composer.json` `require.php` / `config.platform.php`, container image, and CI to PHP 8.0. Run the full test suite and log any remaining deprecations in `known-issues.md`.
4. **Exit criteria:** `php -l` and `PHPCompatibility` (`testVersion 8.0`) report zero errors; test suite passes on PHP 8.0; deprecations are logged.
5. **Rollback:** Revert the Phase 1 runtime commit (and code-fix commit if needed) and restore the PHP 7.4 Composer platform pin and runtime image.

### Phase 2: PHP 8.0 → 8.1

1. **Pre-checks:** Verify Phase 1 exit criteria are green and check `mysqli` error-handling callers and classes implementing built-in interfaces.
2. **Code fixes (separate commit):** Configure Rector with `LevelSetList::UP_TO_PHP_81` and scan with `vendor/bin/phpcs --standard=PHPCompatibility --runtime-set testVersion 8.1 .`. Fix `null` passed to non-nullable internal parameters, tentative return types, whole-`$GLOBALS` writes, and explicit `mysqli` exception handling (`MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT`).
3. **Switch runtime (separate commit):** Update `composer.json` `require.php` / `config.platform.php`, container image, and CI to PHP 8.1. Run the test suite and log deprecations in `known-issues.md`.
4. **Exit criteria:** `php -l` and `PHPCompatibility` (`testVersion 8.1`) report zero errors; test suite passes on PHP 8.1; deprecations are logged.
5. **Rollback:** Revert the Phase 2 runtime commit and restore the PHP 8.0 Composer platform pin.

### Phase 3: PHP 8.1 → 8.2

1. **Pre-checks:** Review `known-issues.md` for PHP 8.1 deprecations and scan classes for undeclared dynamic properties.
2. **Code fixes (separate commit):** Configure Rector with `LevelSetList::UP_TO_PHP_82` and scan with `vendor/bin/phpcs --standard=PHPCompatibility --runtime-set testVersion 8.2 .`. Declare class properties explicitly (use `#[\AllowDynamicProperties]` only as a temporary bridge), replace `utf8_encode()`/`utf8_decode()`, and replace `${var}` interpolation with `{$var}`.
3. **Switch runtime (separate commit):** Update `composer.json` `require.php` / `config.platform.php`, container image, and CI to PHP 8.2. Run the test suite and log deprecations in `known-issues.md`.
4. **Exit criteria:** `php -l` and `PHPCompatibility` (`testVersion 8.2`) report zero errors; test suite passes on PHP 8.2; dynamic-property deprecations are cleared or tracked.
5. **Rollback:** Revert the Phase 3 runtime commit and restore the PHP 8.1 Composer platform pin.

### Phase 4: PHP 8.2 → 8.3

1. **Pre-checks:** Clear or triage remaining PHP 8.2 deprecations in `known-issues.md` before switching to PHP 8.3.
2. **Code fixes (separate commit):** Configure Rector with `LevelSetList::UP_TO_PHP_83` and scan with `vendor/bin/phpcs --standard=PHPCompatibility --runtime-set testVersion 8.3 .`. Adopt typed class constants and `#[\Override]` only where they improve safety.
3. **Switch runtime (separate commit):** Update `composer.json` `require.php` / `config.platform.php`, container image, and CI to PHP 8.3. Run the test suite and log any new notices in `known-issues.md`.
4. **Exit criteria:** `php -l` and `PHPCompatibility` (`testVersion 8.3`) report zero errors; full test suite and staging smoke tests pass on PHP 8.3.
5. **Rollback:** Revert the Phase 4 runtime commit and restore the PHP 8.2 Composer platform pin.

## Forward Note

PHP 8.3 is in security-only support through 2027-12-31. Plan PHP 8.4 (security
support through 2028-12-31) or PHP 8.5 as the next target once PHP 8.3 is
stable. Note that PHP 8.4 deprecates implicitly nullable parameters
(`function f(string $x = null)` must become `?string $x = null` or
`string|null $x = null`).

## Validation

- Confirm `php -v` reports PHP `8.3.x` in local, CI, and staging environments.
- Run `find . -maxdepth 3 -name "*.php" -not -path "./vendor/*" -exec php -l {} +`.
- Run `vendor/bin/phpcs --standard=PHPCompatibility --runtime-set testVersion 8.3 .`.
- Run `composer validate` and confirm `config.platform.php` and `require.php` agree.
- Run the full test suite and review error logs for deprecation notices.

## Rollback

Each phase uses separate commits for compatibility fixes and the runtime switch.
To roll back any phase, revert that phase's runtime commit and restore the
previous `composer.json` platform pin and container image while keeping passing
characterization tests.

## Research

- [PHP Supported Versions](https://www.php.net/supported-versions.php) - checked 2026-12-30 (PHP 8.1 EOL 2025-12-31, 8.2 EOL 2026-12-31, 8.3 security through 2027-12-31, 8.4 security through 2028-12-31)
- [PHP Unsupported Branches (EOL)](https://www.php.net/eol.php) - checked 2026-12-30 (PHP 7.4 EOL 2022-11-28)
- [endoflife.date — PHP](https://endoflife.date/php) - checked 2026-12-30 (cross-check of PHP cycle EOL dates)
- [PHP 7.0 Removed Extensions](https://www.php.net/manual/en/migration70.removed-exts-sapis.php) - checked 2026-12-30 (`mysql_*` extension removal)
- [PHP 8.0 Backward Incompatible Changes](https://www.php.net/manual/en/migration80.incompatible.php) - checked 2026-12-30 (comparisons, `each()`, curly offsets, `TypeError`/`ValueError`)
- [PHP 8.1 Backward Incompatible Changes](https://www.php.net/manual/en/migration81.incompatible.php) - checked 2026-12-30 (`mysqli` default `MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT`, `$GLOBALS` restrictions)
- [PHP 8.1 Deprecated Features](https://www.php.net/manual/en/migration81.deprecated.php) - checked 2026-12-30 (`null` to non-nullable internal parameters)
- [PHP 8.2 Deprecated Features](https://www.php.net/manual/en/migration82.deprecated.php) - checked 2026-12-30 (dynamic properties, `utf8_encode`/`utf8_decode`, `${}` interpolation)
- [PHP 8.3 New Features](https://www.php.net/manual/en/migration83.new-features.php) - checked 2026-12-30 (typed class constants, `#[\Override]`)
- [PHP 8.4 Deprecated Features](https://www.php.net/manual/en/migration84.deprecated.php) - checked 2026-12-30 (implicitly nullable parameter deprecation)
- [Rector Set Lists Documentation](https://getrector.com/documentation/set-lists) - checked 2026-12-30 (`Rector\Set\ValueObject\LevelSetList::UP_TO_PHP_80` through `UP_TO_PHP_83`)
- [PHPCompatibility Repository](https://github.com/PHPCompatibility/PHPCompatibility) - checked 2026-12-30 (`phpcs --standard=PHPCompatibility --runtime-set testVersion`)
- [Composer Config Documentation](https://getcomposer.org/doc/06-config.md) - checked 2026-12-30 (`config.platform.php`)
