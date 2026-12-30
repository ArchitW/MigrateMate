---
id: vbnet-framework-to-dotnet-10
title: Port VB.NET (.NET Framework 4.x) to .NET 10 LTS
description: Move legacy VB.NET .vbproj projects to SDK-style .NET 10 LTS builds, separating VB-only legacy namespaces and Windows UI dependencies.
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
  - vb
  - vbnet
  - runtime
  - upgrade
source:
  name: vbnet-framework
  versionRange: "4.x"
target:
  name: dotnet
  versionRange: "10"
applicability:
  files:
    - "*.vbproj"
    - packages.config
  indicators:
    - "<TargetFrameworkVersion>v4"
    - "Microsoft.VisualBasic"
validation:
  commands:
    - dotnet build
    - dotnet test
rollback:
  strategy: Revert the SDK-style .vbproj conversion and net10.0 target commits back to the .NET Framework 4.x baseline.
relatedRecipes:
  - dotnet-framework-to-dotnet-10
  - strangler-fig-migration
---

# Port VB.NET (`.NET Framework 4.x`) to `.NET 10` LTS

> **Scope Note:** This recipe covers **VB.NET** (`.vbproj` on `.NET Framework`). For classic **VB6** / **VBScript**, treat migration as a strangler-fig rewrite (`strangler-fig-migration`) rather than an in-place upgrade. `.NET 8`/`9` reached EOL on `2026-11-10`; target **`.NET 10` LTS** (`2028-11-14`).

## Summary

VB.NET remains supported on modern `.NET` (`net10.0`), enabling conversion of
legacy `.vbproj` class libraries and console/service apps to SDK-style
projects. Convert `packages.config` to `PackageReference` first and separate
Windows-only UI/API dependencies cleanly.

## When to Use

- Solution contains `.vbproj` files targeting `.NET Framework 4.x`.

## Pre-checks

- Confirm baseline build and tests pass on `.NET Framework 4.x`.
- Inventory `System.Web`, `My.*` application-framework helpers, WCF server, and legacy COM/ActiveX references.

## Risks

- Classic ASP.NET (`System.Web`), WCF server, and COM/ActiveX dependencies do not port directly to cross-platform `.NET 10`.
- VB6/VBScript code cannot be compiled as `.NET 10` without rewriting.

## Migration Steps

1. Migrate `packages.config` to `PackageReference` and convert leaf `.vbproj` class libraries to SDK-style projects (see `dotnet-framework-to-dotnet-10`).
   - Validation: Both legacy host and SDK-style build pass.
   - Exit criteria: Shared VB.NET libraries build cleanly with SDK MSBuild.
2. Replace unsupported Windows-only APIs (`System.Web`, `BinaryFormatter`, `ConfigurationManager`) behind testable seams.
   - Validation: Unit tests cover replaced seams cleanly.
   - Exit criteria: Zero unsupported API blockers remain.
3. Retarget to `net10.0`, run `dotnet build && dotnet test`, and validate in staging.
   - Validation: `dotnet build && dotnet test` exits `0`.
   - Exit criteria: Solution runs cleanly on `.NET 10` LTS.

## Validation

- Run `dotnet --version`, `dotnet build`, and `dotnet test`.

## Rollback

Revert the SDK-style `.vbproj` and `net10.0` target commits back to the
`.NET Framework 4.x` tag.

## Research

- [Microsoft Learn — Visual Basic Documentation](https://learn.microsoft.com/en-us/dotnet/visual-basic/) - checked 2026-12-30 (official VB.NET on modern .NET guidance)
- [Microsoft Learn — Port from .NET Framework to .NET](https://learn.microsoft.com/en-us/dotnet/core/porting/) - checked 2026-12-30 (SDK-style conversion and breaking APIs)
- [endoflife.date — .NET](https://endoflife.date/dotnet) - checked 2026-12-30 (`.NET 10` LTS EOL `2028-11-14`)
