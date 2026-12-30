---
id: angularjs-to-angular
title: Migrate AngularJS 1.x to Modern Angular (Strangler Fig Rewrite)
description: Replace EOL AngularJS 1.x incrementally with modern Angular using a strangler-fig hybrid rewrite — not an in-place upgrade.
ecosystem: javascript
category: framework
risk: critical
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - angularjs
  - angular
  - strangler-fig
  - rewrite
  - migration
source:
  name: angular
  versionRange: "1.x"
target:
  name: "@angular/core"
  versionRange: ">=19"
applicability:
  files:
    - package.json
  packageDependencies:
    - angular
  indicators:
    - "angular.module("
    - "$scope"
    - "ng-app"
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Route traffic back to the AngularJS 1.x shell/route via the routing or feature-flag boundary without removing working Angular slices.
relatedRecipes:
  - strangler-fig-migration
  - strangler-fig-and-phased-rollout
  - feature-flag-cutover
---

# Migrate AngularJS 1.x to Modern Angular (Strangler Fig Rewrite)

> **Rewrite Notice — Not an Incremental In-Place Upgrade:** AngularJS `1.x` reached end of long-term support on `2021-12-31`. Modern Angular (`@angular/core`) is a completely different framework. Treat this as a **strangler-fig rewrite** (`strangler-fig-migration`), not an in-place version bump. Check current Angular support windows at [endoflife.date — Angular](https://endoflife.date/angular) (`21` EOL `2027-06-30`, `22` EOL `2028-06-30`).

## Summary

Attempting a big-bang rewrite from AngularJS 1.x to modern Angular stalls
product delivery and carries critical regression risk. Instead, run both
frameworks side by side (via route-level shell splitting or `@angular/upgrade`
hybrid bootstrapping), replace one vertical slice/route at a time behind a
routing flag, and sunset AngularJS only after the last route moves.

## When to Use

- `package.json` depends on `angular` (`1.x`, AngularJS) rather than `@angular/core`.
- Source uses `angular.module()`, `$scope`, `$http`, or `ng-app`.

## Pre-checks

- Audit routes, shared services, authentication/session cookies, and third-party AngularJS plugins.
- Establish end-to-end characterization tests around user journeys and API contracts before replacing routes.
- Choose the coexistence boundary: reverse-proxy/micro-frontend route split (cleanest separation) or `UpgradeModule` hybrid mode (for deeply interleaved components).
- Follow `strangler-fig-migration` and `feature-flag-cutover` to define route rollback gates.

## Risks

- Running AngularJS and Angular together increases bundle size and requires careful auth/state synchronization during the transition.
- Two-way `$scope` mutation patterns do not map directly to Angular components, services, and reactive state.
- Big-bang rewrites fail to ship value for months and accumulate parity drift.

## Migration Steps

1. Pin end-to-end characterization tests across critical AngularJS user flows (`T-001`).
   - Validation: End-to-end suite passes against production-like AngularJS build.
   - Exit criteria: Observable user journeys and API contracts are verified.
2. Introduce a stable routing/coexistence boundary (reverse-proxy route split or `@angular/upgrade` hybrid bootstrap) sharing authentication and base URL contracts.
   - Validation: Both shells load cleanly in staging with shared session state.
   - Exit criteria: Traffic for one route can switch between AngularJS and Angular cleanly.
3. Convert low-risk leaf routes first as vertical slices in modern Angular; verify parity and roll out behind a feature flag (`feature-flag-cutover`).
   - Validation: End-to-end tests and production telemetry pass for the migrated route.
   - Exit criteria: Migrated slice serves 100% traffic with rollback verified.
4. Repeat slice by slice until zero AngularJS routes remain, prioritizing high-churn routes last only if heavily coupled — or strangle outward around shared data services.
   - Validation: Route inventory confirms every path is served by modern Angular.
   - Exit criteria: Zero production traffic reaches AngularJS routes.
5. Sunset AngularJS: remove `angular` (`1.x`), `$scope` code, hybrid bridge (`@angular/upgrade`), and routing flags in a dedicated cleanup ticket.
   - Validation: `npm ls angular` returns empty; `npm test && npm run build` exits `0`.
   - Exit criteria: Application runs purely on modern Angular.

## Validation

- Run end-to-end suite across migrated and remaining routes at every slice cutover.
- Confirm bundle size, error rates, and auth flows match baseline in staging and production.
- After sunset, confirm `npm ls angular` returns empty.

## Rollback

Flip the route or feature flag back to the AngularJS 1.x shell for the failing
slice immediately. Keep the hybrid boundary in place until all routes stabilize.

## Research

- [Angular — Upgrading from AngularJS](https://angular.dev/guide/upgrade/ajs-to-ng) - checked 2026-12-30 (official incremental AngularJS→Angular guidance)
- [endoflife.date — Angular](https://endoflife.date/angular) - checked 2026-12-30 (current Angular support windows)
- [Martin Fowler — Strangler Fig Application](https://martinfowler.com/bliki/StranglerFigApplication.html) - checked 2026-12-30 (strangler-fig rewrite architecture pattern)
