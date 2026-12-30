---
id: go-legacy-to-supported
title: Upgrade Legacy Go to Supported Go 1.26+
description: Upgrade EOL Go toolchains (<=1.25) to supported Go 1.26/1.27, auditing loop-variable semantics (1.22+), toolchain pins, and vet warnings.
ecosystem: go
category: runtime
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: go
  cycle: "1.26"
tags:
  - go
  - runtime
  - upgrade
source:
  name: go
  versionRange: "<=1.25"
target:
  name: go
  versionRange: "1.26"
applicability:
  files:
    - go.mod
    - Dockerfile
  indicators:
    - "go 1.1"
    - "go 1.20"
    - "go 1.21"
    - "go 1.22"
    - "go 1.23"
    - "go 1.24"
    - "go 1.25"
validation:
  commands:
    - go test ./...
rollback:
  strategy: Revert go.mod, Docker base image, and CI Go version pins to the previous baseline tag.
relatedRecipes:
  - gopath-dep-to-go-modules
  - io-ioutil-to-os-io
---

# Upgrade Legacy Go to Supported Go 1.26+

> **EOL Notice:** Go `1.24` reached EOL on `2026-02-10` and Go `1.25` reached EOL on `2026-08-19`. Supported releases are **Go `1.26`** and **Go `1.27`**.
> Source (checked 2026-12-30): [endoflife.date — Go](https://endoflife.date/go).

## Summary

Go maintains strong backwards compatibility, so most upgrades focus on `go.mod`
language-version semantics (notably per-iteration `for` loop variables introduced
in Go `1.22`), updated `go vet` checks, and upgrading third-party dependencies
for newer compiler toolchains.

## When to Use

- `go.mod`, `Dockerfile`, or CI workflows pin Go `1.25` or older.

## Pre-checks

- Confirm baseline `go test ./...` passes.
- Note whether jumping past Go `1.22` (per-iteration loop variable scoping changes take effect when `go 1.22` or newer is declared in `go.mod`).
- Check CGO dependencies and container base images for target Go availability.

## Risks

- Changing the `go` directive in `go.mod` from `<1.22` to `>=1.22` changes loop-variable capture semantics; rare tests or code relying on shared loop variables change behavior.
- Deprecated/removed stdlib packages or stricter crypto/TLS defaults may trigger failures in old clients.

## Migration Steps

1. Update CI and Docker images to Go `1.26` (or `1.27`) while keeping the existing `go` line in `go.mod`, and run `go test ./...` + `go vet ./...`.
   - Validation: `go version` reports `go1.26+`; tests pass.
   - Exit criteria: Toolchain works with existing module semantics.
2. Bump the `go` directive in `go.mod` to `1.26` (separate commit for clean rollback if crossing `1.22`). Run `go mod tidy` and `go test -race ./...`.
   - Validation: `go vet ./... && go test -race ./...` exits `0`.
   - Exit criteria: Zero new vet errors or loop-variable test regressions.

## Validation

- Confirm `go version` reports `go1.26+` (or `1.27+`).
- Run `go vet ./...`, `go build ./...`, and `go test -race ./...`.

## Rollback

Revert the `go.mod` directive commit and restore the previous Go image/CI pin.

## Research

- [endoflife.date — Go](https://endoflife.date/go) - checked 2026-12-30 (Go `1.24`/`1.25` EOL; `1.26`/`1.27` active)
- [Go 1.22 Release Notes](https://go.dev/doc/go1.22) - checked 2026-12-30 (loop-variable scoping and enhanced `net/http` routing)
