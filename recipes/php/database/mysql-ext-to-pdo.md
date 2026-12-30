---
id: mysql-ext-to-pdo
title: Migrate PHP mysql_* Extension to PDO
description: Replace removed PHP ext/mysql calls with PDO on PHP 5.x as a pre-upgrade seam before running php-7-4-to-8-3.
ecosystem: php
category: database
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - php
  - mysql
  - pdo
  - database
  - migration
source:
  name: ext-mysql
  versionRange: "<7.0"
target:
  name: pdo
  versionRange: ">=5.1"
applicability:
  files:
    - composer.json
  indicators:
    - "mysql_connect("
    - "mysql_query("
    - "mysql_fetch_assoc("
    - "mysql_real_escape_string("
validation:
  commands:
    - find . -maxdepth 3 -name "*.php" -not -path "./vendor/*" -exec php -l {} +
rollback:
  strategy: Revert database adapter and caller commits to the ext/mysql baseline while retaining characterization tests.
relatedRecipes:
  - php-7-4-to-8-3
  - php-pdo-prepared-statements
  - php-legacy-to-8x-runtime
---

# Migrate PHP `mysql_*` Extension to PDO

> **Mandatory Ordering:** Execute this recipe on **PHP 5.x BEFORE** running [`php-7-4-to-8-3`](../runtime/php-7-4-to-8-3.md). The `mysql_*` extension was removed in PHP 7.0. Because PDO has existed since PHP 5.1, migrated code runs on both old PHP 5.x and modern PHP 8.x runtimes — making this a safe pre-upgrade seam.

## Summary

This recipe covers the **driver migration mechanics** from the removed
`ext/mysql` (`mysql_*`) API to `PDO`. For the SQL-injection security rationale
and parameterized wrapper design, follow
[`php-pdo-prepared-statements`](../security/php-pdo-prepared-statements.md)
(this recipe complements it without duplicating that guidance).

*Alternative target:* `mysqli` is also available on modern PHP, but PDO is
preferred here for driver portability and named parameter support.

## When to Use

- PHP 5.x codebases calling `mysql_connect`, `mysql_query`, `mysql_fetch_*`, `mysql_num_rows`, `mysql_insert_id`, `mysql_error`, or `mysql_real_escape_string`.
- Pre-upgrade preparation before starting `php-7-4-to-8-3` or `php-legacy-to-8x-runtime`.

## Pre-checks

- Confirm `ext-pdo` and `ext-pdo_mysql` are enabled (`php -m`).
- Inventory every `mysql_*` call site (`rg "mysql_[a-z_]+\("`).
- Identify callers relying on `mysql_num_rows()`, implicit default connections, `SET NAMES`, or `mysql_error()` return values.
- Use `suggest_seams` to isolate database calls behind a wrapper seam before swapping the driver.
- Create a migration branch and baseline tag.

## API Mapping

| Legacy `mysql_*` API | PDO Replacement | Notes |
| --- | --- | --- |
| `mysql_connect($h, $u, $p)` + `mysql_select_db($db)` | `new PDO("mysql:host=$h;dbname=$db;charset=utf8mb4", $u, $p, $opts)` | Pass `charset=utf8mb4` in the DSN and error/prepare attributes in `$opts`. |
| `mysql_query($sql)` | `$pdo->query($sql)` or `$pdo->prepare($sql)` + `$stmt->execute($params)` | Use `prepare` + `execute` for any query with input values. |
| `mysql_fetch_assoc($res)` | `$stmt->fetch(PDO::FETCH_ASSOC)` | Returns `false` when no rows remain. |
| `mysql_fetch_array($res)` | `$stmt->fetch(PDO::FETCH_BOTH)` | Explicit fetch mode avoids unexpected array shapes. |
| `mysql_insert_id()` | `$pdo->lastInsertId()` | Returns a string ID on MySQL. |
| `mysql_error()` | `PDOException` (or `$pdo->errorInfo()` / `$stmt->errorInfo()`) | With `PDO::ERRMODE_EXCEPTION`, failures throw instead of returning `false`. |
| `mysql_real_escape_string($v)` + interpolation | Prepared statement with bound parameters | Never concatenate escaped values into SQL; see `php-pdo-prepared-statements`. |

## Risks (Silent-Bug Traps)

1. **`charset=utf8mb4` in the DSN — not `SET NAMES` after connect:** running `SET NAMES` after connecting can leave client-side quoting mismatched from the connection charset.
   - Validation assertion: inspect connection factory tests/config to confirm `charset=utf8mb4` is in the DSN and zero `SET NAMES` queries remain.
2. **`PDOStatement::rowCount()` is unreliable for `SELECT` on MySQL:** do not translate `mysql_num_rows()` blindly to `$stmt->rowCount()`. Use `SELECT COUNT(*)` or `count($stmt->fetchAll(...))`.
   - Validation assertion: search migrated code for `->rowCount(` and confirm it is only used for `INSERT`/`UPDATE`/`DELETE`, never `SELECT`.
3. **Explicit PDO attributes:** set `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION` and `PDO::ATTR_EMULATE_PREPARES => false` on every `PDO` instance. See [`php-pdo-prepared-statements`](../security/php-pdo-prepared-statements.md) for the security rationale.
   - Validation assertion: assert both attributes are configured in the connection factory unit test.

## Migration Steps

1. **Characterization tests first (`T-001`):** capture representative query result sets, empty results, insert IDs, and error cases before swapping the driver. Use `suggest_seams` if queries are interleaved with request globals.
   - Validation: Characterization tests pass against the existing `mysql_*` code on PHP 5.x (or an isolated fixture/wrapper).
   - Exit criteria: Representative query outputs and edge cases are pinned.
2. **Introduce a PDO connection factory:** construct `PDO` with `charset=utf8mb4` in the DSN, `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION`, and `PDO::ATTR_EMULATE_PREPARES => false`.
   - Validation: Unit test asserts DSN contains `charset=utf8mb4` and both PDO attributes are set.
   - Exit criteria: One shared factory creates connections without `SET NAMES`.
3. **Migrate query callers behind a narrow helper:** replace `mysql_query`, `mysql_fetch_assoc`, `mysql_fetch_array`, `mysql_insert_id`, `mysql_error`, and `mysql_real_escape_string` using the API mapping table above and [`php-pdo-prepared-statements`](../security/php-pdo-prepared-statements.md).
   - Validation: `php -l` and characterization tests pass after each migrated module.
   - Exit criteria: Migrated modules return identical result shapes and handle exceptions properly.
4. **Replace `mysql_num_rows()` safely:** switch count checks to `SELECT COUNT(*)` or `count($rows)` rather than `rowCount()`.
   - Validation: Search for `->rowCount(` on `SELECT` queries returns zero matches; count assertions pass.
   - Exit criteria: No `SELECT` count logic relies on `PDOStatement::rowCount()`.
5. **Confirm full removal:** verify zero `mysql_*` calls remain across non-vendored files.
   - Validation: `rg "mysql_[a-z_]+\("` returns zero matches (excluding comments/docs).
   - Exit criteria: Codebase is ready to begin [`php-7-4-to-8-3`](../runtime/php-7-4-to-8-3.md).

## Validation

- Run `find . -maxdepth 3 -name "*.php" -not -path "./vendor/*" -exec php -l {} +`.
- Run `rg "mysql_[a-z_]+\("` and confirm zero remaining calls.
- Confirm DSN includes `charset=utf8mb4` and no `SET NAMES` calls remain.
- Confirm `PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION` and `PDO::ATTR_EMULATE_PREPARES => false` are set in the connection factory.
- Confirm `SELECT` counts use `SELECT COUNT(*)` or `count($rows)` instead of `rowCount()`.

## Rollback

Revert the commits converting each module from `ext/mysql` to PDO on PHP 5.x.
Keep the characterization tests so regressions remain visible during the retry.

## Research

- [PHP 7.0 Removed Extensions (`ext/mysql`)](https://www.php.net/manual/en/migration70.removed-exts-sapis.php) - checked 2026-12-30 (removal of `mysql_*` in PHP 7.0)
- [PHP Manual — PDO](https://www.php.net/manual/en/book.pdo.php) - checked 2026-12-30 (PDO availability since PHP 5.1 and core API)
- [PHP Manual — `PDO::setAttribute`](https://www.php.net/manual/en/pdo.setattribute.php) - checked 2026-12-30 (`PDO::ATTR_ERRMODE`, `PDO::ERRMODE_EXCEPTION`, `PDO::ATTR_EMULATE_PREPARES`)
- [PHP Manual — `PDOStatement::rowCount`](https://www.php.net/manual/en/pdostatement.rowcount.php) - checked 2026-12-30 (`rowCount()` behavior note for `SELECT` statements)
- [PHP Manual — MySQLi](https://www.php.net/manual/en/book.mysqli.php) - checked 2026-12-30 (alternative target reference)
