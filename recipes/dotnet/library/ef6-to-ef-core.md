---
id: ef6-to-ef-core
title: Port Entity Framework 6 to Entity Framework Core
description: Migrate EF6 DbContext, model mappings, lazy loading, and raw SQL queries to Entity Framework Core safely with query-parity tests.
ecosystem: dotnet
category: library
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - dotnet
  - entity-framework
  - ef-core
  - orm
  - migration
source:
  name: EntityFramework
  versionRange: "6.x"
target:
  name: Microsoft.EntityFrameworkCore
  versionRange: "10.x"
applicability:
  files:
    - "*.csproj"
    - packages.config
  indicators:
    - "EntityFramework"
    - "System.Data.Entity"
    - "DbModelBuilder"
validation:
  commands:
    - dotnet test
rollback:
  strategy: Revert EF Core package and DbContext edits back to EF6 behind the repository/query seam.
relatedRecipes:
  - dotnet-framework-to-dotnet-10
  - branch-by-abstraction
---

# Port Entity Framework 6 to Entity Framework Core

## Summary

Entity Framework Core is a ground-up redesign, not a drop-in upgrade from EF6.
Because EF6 still runs on modern .NET in SQL Server scenarios for bridging,
migrate one bounded `DbContext` or data-access seam at a time and verify SQL
translation and tracking behavior with characterization tests.

## When to Use

- Projects reference `EntityFramework` (`6.x`) and import `System.Data.Entity`.
- Moving to modern .NET or adopting EF Core performance/provider features.

## Pre-checks

- Audit EDMX (Database-First) models vs Code-First models (`EDMX` is not supported in EF Core; scaffold or convert to fluent code mappings).
- Inventory lazy loading, stored procedures, `DbQuery`, complex types, and client-evaluated LINQ expressions.
- Pin baseline query results and transaction behavior with integration/characterization tests (`T-001`).
- Create a migration branch and baseline tag.

## Risks

- EF Core disables lazy loading by default (use explicit `.Include(...)` or opt into proxies intentionally).
- LINQ expressions EF6 translated to SQL may throw in EF Core when untranslatable.
- `DbModelBuilder` → `ModelBuilder` and `EntityTypeConfiguration` → `IEntityTypeConfiguration<T>` require fluent mapping updates.
- Migrations history tables differ (`__MigrationHistory` vs `__EFMigrationsHistory`); baseline carefully against existing production schemas.

## Migration Steps

1. Pin baseline query outputs and write/update integration tests against a representative database fixture.
   - Validation: `dotnet test` passes on EF6.
   - Exit criteria: Read/write behavior is pinned.
2. Convert EDMX models (if present) to Code-First entities and fluent `IEntityTypeConfiguration<T>` mappings.
   - Validation: Generated schema matches existing tables/columns/indexes.
   - Exit criteria: Zero `.edmx` runtime dependencies remain in the target context.
3. Replace `System.Data.Entity` with `Microsoft.EntityFrameworkCore`, update `OnConfiguring`/`OnModelCreating`, and add explicit `.Include(...)` calls where lazy loading was assumed.
   - Validation: `dotnet build && dotnet test` exits `0`.
   - Exit criteria: Zero N+1 or missing-navigation bugs in query tests.
4. Baseline EF Core migrations (`__EFMigrationsHistory`) against the existing schema before deploying schema changes.
   - Validation: Migration dry-run/script matches expected database state with no destructive drops.
   - Exit criteria: Staging migration check passes cleanly.

## Validation

- Run `dotnet test` covering queries, eager loading, transactions, and null handling.
- Inspect generated SQL logs for unexpected client evaluation or N+1 queries.

## Rollback

Revert the EF Core conversion commits for the affected `DbContext` and restore
the EF6 configuration tag.

## Research

- [Microsoft Learn — Compare EF Core and EF6](https://learn.microsoft.com/en-us/ef/efcore-and-ef6/) - checked 2026-12-30 (official feature parity and porting guidance)
- [endoflife.date — .NET](https://endoflife.date/dotnet) - checked 2026-12-30 (`.NET 10` LTS alignment)
