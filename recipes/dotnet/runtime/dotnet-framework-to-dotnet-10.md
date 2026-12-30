---
id: dotnet-framework-to-dotnet-10
title: Port .NET Framework 4.x to .NET 10 LTS
description: Port legacy Windows-only .NET Framework 4.x projects to cross-platform .NET 10 LTS using SDK-style .csproj conversion and .NET Upgrade Assistant.
ecosystem: dotnet
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: dotnet
  cycle: "10"
tags:
  - dotnet
  - csharp
  - runtime
  - lts
  - upgrade
source:
  name: dotnet-framework
  versionRange: "4.x"
target:
  name: dotnet
  versionRange: "10"
applicability:
  files:
    - "*.csproj"
    - packages.config
  indicators:
    - "TargetFrameworkVersion"
    - "packages.config"
    - "<TargetFramework>net4"
validation:
  commands:
    - dotnet test
    - dotnet build
rollback:
  strategy: Revert the SDK-style project conversion and .NET 10 target commits back to the .NET Framework 4.x tag.
relatedRecipes:
  - ef6-to-ef-core
  - aspnet-mvc-to-core
  - newtonsoft-json-to-system-text-json
---

# Port .NET Framework 4.x to .NET 10 LTS

> **Lifecycle Notice:** `.NET 8` LTS and `.NET 9` both reached EOL on **`2026-11-10`**. Target **`.NET 10` LTS** (EOL **`2028-11-14`**; `.NET 11` also available through `2028-11-14`).
> Source (checked 2026-12-30): [endoflife.date — .NET](https://endoflife.date/dotnet).

## Summary

Porting .NET Framework 4.x to .NET 10 LTS moves legacy Windows-coupled
projects onto modern SDK-style `.csproj` files, `PackageReference` NuGet
management, and the cross-platform .NET runtime. Extract shared class libraries
to `.NET Standard 2.0` first when possible so legacy and modern hosts coexist
during transition.

## When to Use

- `.csproj` files use legacy MSBuild format (`TargetFrameworkVersion` `v4.x`) or `packages.config`.
- Solution runs on unsupported `.NET Framework` builds or must migrate off Windows-only hosting.

## Pre-checks

- Confirm baseline tests build and pass on .NET Framework 4.x.
- Run .NET Upgrade Assistant analysis to inventory unsupported Windows-only APIs (`System.Web`, WCF server, `AppDomain`, `BinaryFormatter`, Registry).
- Migrate `packages.config` to `PackageReference` before converting `.csproj` format.
- Create a migration branch and baseline tag.

## Risks

- `System.Web` (classic ASP.NET), `BinaryFormatter`, remoting, and `AppDomain` creation are unavailable in modern .NET.
- Legacy NuGet packages without `.NET Standard 2.0` or `.NET 8+` builds block compilation until replaced.
- `web.config` / `app.config` XML configuration must migrate to `appsettings.json` and `Microsoft.Extensions.Configuration`.

## Migration Steps

1. Pin a clean branch and tag the .NET Framework 4.x baseline.
   - Validation: Baseline solution builds and tests pass.
   - Exit criteria: Rollback point recorded.
2. Convert class libraries bottom-up (leaf libraries first) from legacy `.csproj` + `packages.config` to SDK-style `.csproj` using .NET Upgrade Assistant; multi-target `netstandard2.0` where legacy callers still depend on them.
   - Validation: Both legacy host and SDK build pass.
   - Exit criteria: Shared libraries build cleanly with SDK-style MSBuild.
3. Replace removed APIs (`System.Web`, `BinaryFormatter`, `ConfigurationManager` → `IConfiguration`, `HttpContext.Current` → DI).
   - Validation: Unit tests cover replaced seams without Windows-only globals.
   - Exit criteria: Zero unsupported API warnings remain.
4. Retarget executables/hosts to `net10.0`, update CI/Docker to .NET 10 SDK/runtime, and run full tests plus staging smoke checks.
   - Validation: `dotnet --version` reports `10.x`; `dotnet build && dotnet test` exits `0`.
   - Exit criteria: Full solution passes on .NET 10 LTS.

## Validation

- Run `dotnet --version`, `dotnet build`, and `dotnet test`.
- Confirm zero `packages.config` files remain in migrated projects.

## Rollback

Revert the SDK-style conversion and retarget commits to restore the tagged
.NET Framework 4.x solution.

## Research

- [Microsoft Learn — Port from .NET Framework to .NET](https://learn.microsoft.com/en-us/dotnet/core/porting/) - checked 2026-12-30 (official porting strategy and breaking APIs)
- [Microsoft Learn — .NET Upgrade Assistant](https://learn.microsoft.com/en-us/dotnet/core/porting/upgrade-assistant-overview) - checked 2026-12-30 (official upgrade CLI/tooling)
- [endoflife.date — .NET](https://endoflife.date/dotnet) - checked 2026-12-30 (`.NET 8`/`9` EOL `2026-11-10`, `.NET 10` LTS EOL `2028-11-14`)
