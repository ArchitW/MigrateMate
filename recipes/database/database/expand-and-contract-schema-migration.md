---
id: expand-and-contract-schema-migration
title: Zero-Downtime Expand-and-Contract Schema Migrations
description: Apply breaking database schema changes safely across rolling deploys using expand, dual-write/backfill, cutover, and contract phases.
ecosystem: database
category: database
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - database
  - sql
  - schema
  - migration
  - zero-downtime
applicability:
  indicators:
    - "migrations"
    - "ALTER TABLE"
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Switch reads/writes back to the legacy column/table before running the contract drop phase.
relatedRecipes:
  - feature-flag-cutover
  - mysql-5-7-to-8-4
  - postgresql-major-upgrade
---

# Zero-Downtime Expand-and-Contract Schema Migrations

## Summary

Renaming or dropping a live column in one deploy breaks running application
instances during rolling releases. Expand-and-Contract splits every breaking
schema change into reversible phases so old and new application code run
safely against the same database at every step.

## When to Use

- Renaming, splitting, changing types of, or dropping columns/tables in production databases with zero-downtime deploys.

## Pre-checks

- Verify backup/restore procedure and lock-timeout settings on the target database.
- Confirm which application versions can run concurrently during deployment.
- Identify triggers, views, replicas, and ETL readers touching the target table.

## Risks

- Adding a `NOT NULL` column without a safe default or locking a hot table for hours can cause outages.
- Dropping old columns before every running worker/replica stops reading them causes immediate runtime errors.
- Backfilling large tables in one transaction blows WAL/binlog buffers and replication lag.

## Migration Steps

1. **Expand:** add the new nullable column/table (non-blocking) with no breaking drops or renames.
   - Validation: Migration applies cleanly within lock timeout; existing app passes smoke tests.
   - Exit criteria: Both old and new schemas exist safely side by side.
2. **Dual-write & backfill:** deploy app code writing to both old and new fields; backfill historical rows in throttled batches and verify row parity.
   - Validation: Parity query confirms zero mismatches between old and new columns.
   - Exit criteria: Backfill complete and new writes populate both fields.
3. **Cut over reads:** switch reads to the new column/table (optionally behind `feature-flag-cutover`), keeping old writes active for instant rollback.
   - Validation: Error rates, query plans, and contract tests pass.
   - Exit criteria: Zero reads remain on the legacy column/table.
4. **Contract (separate later release):** remove dual-writes and drop the legacy column/table after rollback window expires.
   - Validation: Application runs cleanly with legacy schema removed.
   - Exit criteria: Zero obsolete schema artifacts remain.

## Validation

- Verify lock timeout, replication lag, and row-parity queries before advancing each phase.
- Confirm rollback works before starting the contract phase.

## Rollback

Before Contract: revert the read cutover (or toggle off the feature flag); old
columns still hold current data. After Contract: restore from backup/re-expand.

## Research

- [PostgreSQL — `pg_upgrade` & Schema Safety](https://www.postgresql.org/docs/current/pgupgrade.html) - checked 2026-12-30 (production upgrade safety reference)
- [MySQL 8.4 Reference Manual — Upgrading](https://dev.mysql.com/doc/refman/8.4/en/upgrading.html) - checked 2026-12-30 (production upgrade safety reference)
