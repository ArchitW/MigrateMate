---
id: mysql-5-7-to-8-4
title: Upgrade MySQL 5.7 / 8.0 to MySQL 8.4 LTS
description: Upgrade EOL MySQL 5.7 (via 8.0) or EOL MySQL 8.0 to MySQL 8.4 LTS with Upgrade Checker validation, auth-plugin checks, and replication ordering.
ecosystem: database
category: database
risk: critical
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: mysql
  cycle: "8.4"
tags:
  - database
  - mysql
  - sql
  - lts
  - upgrade
source:
  name: mysql
  versionRange: "5.7"
target:
  name: mysql
  versionRange: "8.4"
applicability:
  indicators:
    - "mysql"
    - "mysqld"
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Restore verified logical/physical backup or switch traffic back to the untouched pre-upgrade replica/snapshot.
relatedRecipes:
  - expand-and-contract-schema-migration
  - mysql-ext-to-pdo
---

# Upgrade MySQL 5.7 / 8.0 to MySQL 8.4 LTS

> **EOL Warning:** MySQL `5.7` reached EOL on **`2023-10-31`** and MySQL `8.0` reached EOL on **`2026-04-30`**. Target **MySQL `8.4` LTS** (EOL **`2032-04-30`**; MySQL `9.7` LTS is also available through `2034-04-30`).
> Source (checked 2026-12-30): [endoflife.date — MySQL](https://endoflife.date/mysql).

## Summary

MySQL does not support skipping directly from `5.7` to `8.4` in place: hop
**`5.7 → 8.0` → `8.4` LTS**. Audit removed auth plugins (`mysql_native_password`
disabled by default in 8.4), removed system variables, reserved keywords, and
client driver compatibility before cutting over production.

## When to Use

- Running MySQL `5.7` or `8.0` in production or staging.

## Pre-checks

- Take and **test-restore** a full backup before touching any instance.
- Run MySQL Shell Upgrade Checker (`util.checkForServerUpgrade`) before **each** major hop (`5.7→8.0` and `8.0→8.4`).
- Audit `sql_mode`, character sets (`utf8mb4`), reserved keywords, and authentication plugins (`caching_sha2_password` vs `mysql_native_password`).
- Verify application drivers/ORMs support `caching_sha2_password` and TLS defaults.

## Risks

- Skipping `8.0` during in-place upgrade from `5.7` to `8.4` is unsupported.
- `mysql_native_password` is disabled by default in MySQL 8.4; legacy accounts/drivers fail authentication unless migrated to `caching_sha2_password` or explicitly re-enabled temporarily.
- Removed variables and stricter `sql_mode` break startup configs or legacy queries.
- In-place major upgrades are not directly reversible; downgrade requires backup restore or replication cutover.

## Migration Steps

1. Verify a full backup restores cleanly in an isolated staging environment.
   - Validation: Restored instance passes row-count and application smoke checks.
   - Exit criteria: Tested rollback backup exists.
2. Run upgrade checker on `5.7`, resolve all errors/reserved keywords/obsolete configs, then hop `5.7 → 8.0` on staging and verify application queries.
   - Validation: Application integration suite passes against MySQL `8.0`.
   - Exit criteria: Zero upgrade-checker errors for `8.4`.
3. Migrate user accounts and client drivers to `caching_sha2_password`, remove deprecated `8.0` config variables, and upgrade `8.0 → 8.4` LTS (upgrade replicas before promoting primary where using replication).
   - Validation: `SELECT VERSION();` reports `8.4.x`; auth, TLS, replication, and application tests pass.
   - Exit criteria: Production traffic runs cleanly on MySQL `8.4` LTS.

## Validation

- Confirm `SELECT VERSION();` returns `8.4.x`.
- Verify client logins, TLS connections, replication lag, and slow-query logs.

## Rollback

Switch traffic back to the pre-upgrade blue/green instance or restore the
verified pre-upgrade backup.

## Research

- [MySQL 8.4 Reference Manual — Upgrading](https://dev.mysql.com/doc/refman/8.4/en/upgrading.html) - checked 2026-12-30 (official MySQL 8.4 upgrade prerequisites and removals)
- [endoflife.date — MySQL](https://endoflife.date/mysql) - checked 2026-12-30 (MySQL `5.7` EOL `2023-10-31`, `8.0` EOL `2026-04-30`, `8.4` LTS EOL `2032-04-30`)
