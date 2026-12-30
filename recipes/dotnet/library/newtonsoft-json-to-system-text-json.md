---
id: newtonsoft-json-to-system-text-json
title: Migrate Newtonsoft.Json to System.Text.Json
description: Replace Newtonsoft.Json with built-in System.Text.Json incrementally, validating serialization casing, nulls, enums, and polymorphism.
ecosystem: dotnet
category: library
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - dotnet
  - json
  - system-text-json
  - newtonsoft
  - migration
source:
  name: Newtonsoft.Json
  versionRange: "*"
target:
  name: System.Text.Json
  versionRange: "*"
applicability:
  files:
    - "*.csproj"
  indicators:
    - "Newtonsoft.Json"
    - "JsonConvert."
    - "JObject"
validation:
  commands:
    - dotnet test
rollback:
  strategy: Restore Newtonsoft.Json on the affected serializer seam while keeping contract tests pinned.
relatedRecipes:
  - dotnet-framework-to-dotnet-10
  - golden-master-approval-testing
---

# Migrate `Newtonsoft.Json` to `System.Text.Json`

## Summary

`System.Text.Json` ships built into modern .NET with lower allocations and
stronger defaults than `Newtonsoft.Json`, but it is stricter on casing,
comments, trailing commas, enum strings, and `JObject` dynamic manipulation.
Use golden-master payload tests (`golden-master-approval-testing`) to confirm
wire-format parity before removing `Newtonsoft.Json`.

## When to Use

- Projects depend on `Newtonsoft.Json` for standard DTO serialization/deserialization.
- Moving to modern .NET and wanting fewer external dependencies or better throughput.

## Pre-checks

- Inventory usages of `JsonConvert`, `JObject`/`JArray`/`JToken`, custom `JsonConverter`, `[JsonProperty]`, `TypeNameHandling`, and `ReferenceLoopHandling`.
- Capture golden JSON snapshots of key API responses and persisted JSON blobs (`T-001`).
- Note security win: avoid carrying `TypeNameHandling.All/Auto` patterns into new code.
- Create a migration branch and baseline tag.

## Risks

- Property matching is **case-sensitive** by default in `System.Text.Json` (unlike `Newtonsoft.Json`).
- Single-quoted strings, comments, trailing commas, and string-encoded numbers are rejected by default.
- Enums serialize as integers unless `JsonStringEnumConverter` is configured.
- `ReferenceHandler.Preserve` / `IgnoreCycles` differs from `ReferenceLoopHandling.Ignore`.

## Migration Steps

1. Capture golden JSON payload snapshots for key DTOs, API endpoints, and persisted documents.
   - Validation: Snapshot tests pass on `Newtonsoft.Json`.
   - Exit criteria: Wire format baseline is locked.
2. Replace `JsonConvert.SerializeObject` / `DeserializeObject` behind one helper/options configuration (`JsonSerializerOptions`), mapping attributes (`[JsonProperty]` → `[JsonPropertyName]`, `[JsonIgnore]`).
   - Validation: Golden snapshot tests match byte-for-byte (or intentionally approved diff).
   - Exit criteria: DTO serialization matches baseline casing, nulls, and enums.
3. Replace `JObject`/`JArray` usages with `JsonNode`/`JsonObject` (mutable) or `JsonDocument` (read-only), and port custom `JsonConverter` implementations.
   - Validation: `dotnet test` exits `0`.
   - Exit criteria: Zero `Newtonsoft.Json` imports remain in migrated projects.
4. Remove the `Newtonsoft.Json` package reference and rebuild.
   - Validation: `dotnet list package` shows no direct `Newtonsoft.Json` reference; `dotnet test` passes.
   - Exit criteria: Clean removal complete.

## Validation

- Run `dotnet test` including golden JSON payload parity tests.
- Smoke-test external API integrations and persisted JSON deserialization.

## Rollback

Revert only the failing module's serializer switch commit; keep golden JSON
contract tests intact.

## Research

- [Microsoft Learn — Migrate from Newtonsoft.Json to System.Text.Json](https://learn.microsoft.com/en-us/dotnet/standard/serialization/system-text-json/migrate-from-newtonsoft) - checked 2026-12-30 (official behavioral differences and API mapping table)
