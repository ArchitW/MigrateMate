---
id: gopath-dep-to-go-modules
title: Migrate GOPATH / dep / glide to Go Modules
description: Replace legacy GOPATH, dep (Gopkg.toml), or glide dependency management with go.mod and go.sum reproducible builds.
ecosystem: go
category: build-tool
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - go
  - go-modules
  - build
  - migration
source:
  name: gopath
  versionRange: "*"
target:
  name: go-modules
  versionRange: "*"
applicability:
  files:
    - Gopkg.toml
    - glide.yaml
    - vendor/vendor.json
  indicators:
    - "Gopkg.toml"
    - "glide.yaml"
    - "GOPATH"
validation:
  commands:
    - go test ./...
rollback:
  strategy: Restore Gopkg.toml/glide.yaml and remove go.mod/go.sum to revert to legacy GOPATH builds.
relatedRecipes:
  - go-legacy-to-supported
  - io-ioutil-to-os-io
---

# Migrate `GOPATH` / `dep` / `glide` to Go Modules

## Summary

Go Modules (`go.mod` and `go.sum`) are the standard dependency system in Go,
replacing `GOPATH`, `dep`, `glide`, and `govendor`. Migrating enables
reproducible builds outside `GOPATH/src` and unlocks supported Go toolchains.

## When to Use

- Repository contains `Gopkg.toml`/`Gopkg.lock`, `glide.yaml`, `vendor/vendor.json`, or lacks `go.mod`.

## Pre-checks

- Confirm baseline tests pass under the current setup.
- Record pinned versions from `Gopkg.lock` / `glide.lock`.
- Check for internal packages or forks needing `replace` directives or `GOPRIVATE`.

## Risks

- Major versions `>= v2` require `/v2` (or `/vN`) import path suffixes in Go Modules.
- Transitive upgrades during `go mod tidy` can introduce breaking dependency changes if lock pins were dropped.

## Migration Steps

1. Run `go mod init <module-path>` at the repository root (Go automatically imports pins from supported legacy lock files if present, otherwise inspect `Gopkg.lock` manually).
   - Validation: `go.mod` exists with the canonical module path.
   - Exit criteria: Module path matches import paths across the repository.
2. Run `go mod tidy` and review `go.mod`/`go.sum` diffs for unexpected major bumps or missing `/vN` suffixes.
   - Validation: `go build ./...` succeeds with `GO111MODULE=on` outside `GOPATH`.
   - Exit criteria: Build resolves cleanly from `go.mod` and `go.sum`.
3. Update CI/Docker scripts to drop `GOPATH` assumptions and run `go test ./...`, then remove `Gopkg.*` / `glide.*` in a cleanup commit.
   - Validation: `go test ./...` exits `0`.
   - Exit criteria: Zero legacy dependency manifests remain.

## Validation

- Run `go build ./...`, `go vet ./...`, and `go test ./...` outside `GOPATH`.
- Confirm `go.mod` and `go.sum` are committed and clean (`go mod verify`).

## Rollback

Remove `go.mod`/`go.sum` and restore legacy lock files and CI `GOPATH` flags.

## Research

- [Go Blog — Migrating to Go Modules](https://go.dev/blog/migrating-to-go-modules) - checked 2026-12-30 (official migration workflow from legacy Go dependency managers)
- [endoflife.date — Go](https://endoflife.date/go) - checked 2026-12-30 (supported Go release schedule)
