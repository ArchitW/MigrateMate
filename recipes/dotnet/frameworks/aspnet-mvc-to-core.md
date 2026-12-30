---
id: aspnet-mvc-to-core
title: Migrate ASP.NET MVC 5 / Web API to ASP.NET Core
description: Replace classic System.Web ASP.NET MVC/Web API applications with ASP.NET Core incrementally using strangler-fig routing and YARP/adapters.
ecosystem: dotnet
category: framework
risk: critical
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - dotnet
  - aspnet
  - aspnet-core
  - strangler-fig
  - migration
source:
  name: aspnet-mvc
  versionRange: "5.x"
target:
  name: aspnet-core
  versionRange: "10.x"
applicability:
  files:
    - "*.csproj"
    - Web.config
    - Global.asax
  indicators:
    - "System.Web.Mvc"
    - "System.Web.Http"
    - "Global.asax"
validation:
  commands:
    - dotnet test
    - dotnet build
rollback:
  strategy: Route traffic back to the classic IIS/ASP.NET MVC host via the proxy seam without reverting migrated endpoints.
relatedRecipes:
  - dotnet-framework-to-dotnet-10
  - strangler-fig-migration
  - feature-flag-cutover
---

# Migrate ASP.NET MVC 5 / Web API to ASP.NET Core

> **Rewrite Pattern:** Classic ASP.NET relies heavily on `System.Web`, `Global.asax`, and `Web.config`. Prefer an incremental **strangler-fig** cutover (route-by-route behind a reverse proxy) rather than a big-bang rewrite.

## Summary

ASP.NET Core replaces `System.Web` with a cross-platform middleware pipeline,
built-in dependency injection, `IConfiguration` (`appsettings.json`), and
unified MVC/Web API controllers (`ControllerBase` / minimal APIs). Migrate one
route/controller slice at a time while proxying unmigrated endpoints to the
classic app.

## When to Use

- Application imports `System.Web.Mvc` or `System.Web.Http` and boots via `Global.asax` / `Web.config`.

## Pre-checks

- Inventory HTTP modules, handlers, `ActionFilterAttribute` filters, `HttpContext.Current` calls, and Session/Auth cookies.
- Pin HTTP contract/end-to-end characterization tests for critical endpoints (`T-001`).
- Set up a reverse proxy or route-splitting host so classic ASP.NET and ASP.NET Core share one external URL.
- Create a migration branch and baseline tag.

## Risks

- `HttpContext.Current`, `System.Web.Caching`, and `Global.asax` lifecycle hooks do not exist in ASP.NET Core.
- Auth cookie format and session state differ between classic ASP.NET and ASP.NET Core unless explicitly bridged.
- JSON serialization defaults switch to `System.Text.Json` (case sensitivity, reference loops, date formats).

## Migration Steps

1. Pin end-to-end HTTP tests across routes, auth flows, and error responses.
   - Validation: End-to-end suite passes against the classic ASP.NET host.
   - Exit criteria: Observable HTTP contracts are captured.
2. Stand up a new ASP.NET Core (`net10.0`) host alongside the classic app with a reverse proxy forwarding unmigrated routes back to classic ASP.NET.
   - Validation: Both hosts respond cleanly behind the single entrypoint in staging.
   - Exit criteria: Route-level rollback toggle is verified.
3. Migrate configuration (`Web.config` → `appsettings.json` / `IConfiguration`), HTTP modules → middleware, and controllers slice by slice, replacing `HttpContext.Current` with constructor-injected services.
   - Validation: Contract tests pass for each migrated route.
   - Exit criteria: Error rates and auth/cookie behavior match classic ASP.NET.
4. Decommission `Global.asax`, `Web.config`, and the classic IIS host after zero routes fall through.
   - Validation: `dotnet build && dotnet test` exits `0`.
   - Exit criteria: All production traffic serves solely from ASP.NET Core.

## Validation

- Run HTTP contract/integration tests covering migrated endpoints, auth, and error status codes.
- Verify proxy fallback route rollback works before cutting over high-traffic routes.

## Rollback

Point the reverse proxy rule back to the classic ASP.NET MVC/Web API host for
any failing route immediately.

## Research

- [Microsoft Learn — Migrate from ASP.NET to ASP.NET Core](https://learn.microsoft.com/en-us/aspnet/core/migration/proper-to-2x/) - checked 2026-12-30 (official architectural mapping from `System.Web` to ASP.NET Core)
- [Microsoft Learn — .NET Upgrade Assistant](https://learn.microsoft.com/en-us/dotnet/core/porting/upgrade-assistant-overview) - checked 2026-12-30 (incremental ASP.NET upgrade tooling)
- [endoflife.date — .NET](https://endoflife.date/dotnet) - checked 2026-12-30 (`.NET 10` LTS EOL `2028-11-14`)
