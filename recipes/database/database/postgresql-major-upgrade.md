---
id: postgresql-major-upgrade
title: Upgrade PostgreSQL Major Version
description: Perform safe PostgreSQL major-version upgrades toward PostgreSQL 17+ using pg_upgrade --check, extension audits, and post-upgrade ANALYZE.
ecosystem: database
category: database
risk: critical
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: postgresql
  cycle: "17"
tags:
  - database
  - postgresql
  - sql
  - upgrade
source:
  name: postgresql
  versionRange: "<=16"
target:
  name: postgresql
  versionRange: "17"
applicability:
  indicators:
    - "postgres"
    - "postgresql"
    - "pg_"
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Keep the old data directory/instance untouched until post-upgrade validation completes, then switch back if needed.
relatedRecipes:
  - expand-and-contract-schema-migration
---

# Upgrade PostgreSQL Major Version

> **Lifecycle Notice:** PostgreSQL `14` reached EOL on **`2026-11-12`**. PostgreSQL `17` is supported through **`2029-11-08`** (`18` through `2030-11-14`; `19` through `2031-11-19`).
> Source (checked 2026-12-30): [endoflife.date — PostgreSQL](https://endoflife.date/postgresql).

## Summary

PostgreSQL major upgrades change internal on-disk formats and require either
`pg_upgrade`, logical replication (lowest downtime), or `pg_dump`/`pg_restore`.
Always run `pg_upgrade --check`, audit extensions and collation changes, and
run planner statistics updates (`vacuumdb --all --analyze-in-stages`) right
after cutover.

## When to Use

- Running PostgreSQL `14` (EOL) or an older major version approaching EOL.

## Pre-checks

- Test-restore a recent full backup in staging.
- Audit installed extensions (PostGIS, pgvector, etc.) for availability in the target major version.
- Check OS/glibc or ICU collation version differences (can require index rebuilds to avoid silent corruption).
- Verify client drivers and connection poolers (PgBouncer, etc.) support target auth defaults (`scram-sha-256`).

## Risks

- Skipping post-upgrade `ANALYZE` leaves planner statistics empty, causing severe query regressions immediately after cutover.
- Using `pg_upgrade --link` modifies/shares files with the old cluster once the new cluster starts accepting writes — disabling simple fallback to the old cluster.
- Collation mismatches between OS versions can silently corrupt B-tree indexes on text columns until reindexed.

## Migration Steps

1. Take and verify a full backup; install target PostgreSQL `17` (or `18`/`19`) binaries and matching extensions on staging.
   - Validation: Backup restores cleanly and extensions load in target version.
   - Exit criteria: Verified rollback path and matching extensions exist.
2. Run `pg_upgrade --check` (or rehearse logical replication cutover) against the staging clone.
   - Validation: `pg_upgrade --check` reports compatible clusters with zero blockers.
   - Exit criteria: No incompatible extensions, data types, or settings remain.
3. Perform the upgrade (prefer logical replication or non-`--link` snapshot when instant rollback is required), then immediately run `vacuumdb --all --analyze-in-stages` (and reindex if collations changed).
   - Validation: `SELECT version();` reports target major; application tests, query latencies, and extension checks pass.
   - Exit criteria: Production traffic runs cleanly with refreshed statistics.

## Validation

- Confirm `SELECT version();` returns the target major release.
- Verify planner stats, replication slots/standbys, extensions, and key query latencies.

## Rollback

Before starting writes on a linked upgrade (or when using logical
replication / snapshot), switch traffic back to the untouched source cluster;
otherwise restore from the verified pre-upgrade backup.

## Research

- [PostgreSQL Documentation — `pg_upgrade`](https://www.postgresql.org/docs/current/pgupgrade.html) - checked 2026-12-30 (official `--check`, `--link`, and post-upgrade statistics guidance)
- [endoflife.date — PostgreSQL](https://endoflife.date/postgresql) - checked 2026-12-30 (PG `14` EOL `2026-11-12`, `17` EOL `2029-11-08`, `18` EOL `2030-11-14`, `19` EOL `2031-11-19`)
