---
id: gorilla-mux-to-stdlib-or-chi
title: Migrate gorilla/mux to net/http ServeMux (Go 1.22+) or chi
description: Replace gorilla/mux routers with Go 1.22+ enhanced net/http ServeMux or lightweight chi behind HTTP handler tests.
ecosystem: go
category: library
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - go
  - http
  - routing
  - migration
source:
  name: github.com/gorilla/mux
  versionRange: "*"
target:
  name: net/http-or-chi
  versionRange: ">=1.22"
applicability:
  files:
    - go.mod
  indicators:
    - "github.com/gorilla/mux"
    - "mux.NewRouter"
validation:
  commands:
    - go test ./...
rollback:
  strategy: Revert router swap commits back to gorilla/mux while keeping HTTP handler characterization tests.
relatedRecipes:
  - go-legacy-to-supported
  - branch-by-abstraction
---

# Migrate `gorilla/mux` to `net/http` `ServeMux` (Go 1.22+) or `chi`

## Summary

Go `1.22` added HTTP method matching (`GET /items/{id}`) and path wildcards
(`r.PathValue("id")`) directly to `net/http.ServeMux`. For simple routers,
drop `gorilla/mux` for stdlib `net/http`; for nested route groups and richer
middleware composition, migrate to `github.com/go-chi/chi`.

## When to Use

- `go.mod` imports `github.com/gorilla/mux`.
- Service runs Go `1.22` or newer.

## Pre-checks

- Inventory all routes, regex constraints, subrouters, middleware chains, and `mux.Vars(r)` calls.
- Pin `httptest` characterization tests for status codes, path params, `404`/`405` responses, and middleware ordering (`T-001`).

## Risks

- Regex route constraints (for example `{id:[0-9]+}`) are not built into `net/http.ServeMux`; validate inside the handler/middleware.
- Trailing-slash redirect behavior and `405 Method Not Allowed` responses can differ slightly between routers.

## Migration Steps

1. Confirm `httptest` suite covers representative routes, params, `404`/`405`, and middleware order.
   - Validation: `go test ./...` passes on `gorilla/mux`.
   - Exit criteria: HTTP routing behavior is pinned.
2. Replace `mux.NewRouter()` with `http.NewServeMux()` (Go 1.22+ patterns like `"GET /items/{id}"`) or `chi.NewRouter()`.
   - Validation: `go build ./... && go test ./...` exits `0`.
   - Exit criteria: All routes register cleanly without panics.
3. Replace `mux.Vars(r)["id"]` with `r.PathValue("id")` (or `chi.URLParam(r, "id")`) and validate regex constraints explicitly.
   - Validation: Route tests confirm param extraction and invalid-param `400`/`404` responses.
   - Exit criteria: Zero `gorilla/mux` imports remain.
4. Remove `github.com/gorilla/mux` via `go mod tidy`.
   - Validation: `go mod tidy && go test ./...` exits `0`.
   - Exit criteria: Clean removal complete.

## Validation

- Run `go test ./...` and smoke-test `404`/`405` and route-parameter endpoints.
- Confirm `go.mod` no longer lists `github.com/gorilla/mux`.

## Rollback

Revert the router replacement commit while retaining the `httptest` route
characterization tests.

## Research

- [Go 1.22 Release Notes — Enhanced `net/http` Routing](https://go.dev/doc/go1.22) - checked 2026-12-30 (method patterns, wildcards, and `Request.PathValue`)
- [go-chi/chi Repository](https://github.com/go-chi/chi) - checked 2026-12-30 (lightweight stdlib-compatible router alternative)
