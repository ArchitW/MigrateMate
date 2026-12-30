---
id: io-ioutil-to-os-io
title: Replace Deprecated io/ioutil with os and io Packages
description: Replace deprecated Go 1.16+ io/ioutil calls with equivalent functions in os and io using mechanical, low-risk edits.
ecosystem: go
category: library
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - go
  - ioutil
  - refactoring
  - cleanup
source:
  name: io/ioutil
  versionRange: "<1.16"
target:
  name: os-io
  versionRange: ">=1.16"
applicability:
  files:
    - go.mod
  indicators:
    - "io/ioutil"
    - "ioutil."
validation:
  commands:
    - go test ./...
rollback:
  strategy: Revert the import/call-site commit; io/ioutil remains present in stdlib for compatibility.
relatedRecipes:
  - go-legacy-to-supported
---

# Replace Deprecated `io/ioutil` with `os` and `io` Packages

## Summary

Go `1.16` deprecated the entire `io/ioutil` package because all of its helpers
moved directly into `io` and `os`. Replacing `ioutil.*` calls is mechanical and
zero-dependency.

## When to Use

- Source files import `"io/ioutil"`.

## Pre-checks

- Confirm `go.mod` targets Go `1.16` or newer.
- Search for all `ioutil.` calls (`rg "io/ioutil|ioutil\\."`).

## Risks

- Minor edge case: check file permissions passed to `os.WriteFile` match the original `ioutil.WriteFile` call.

## Migration Steps

1. Replace each call with its stdlib equivalent:
   - `ioutil.ReadAll` → `io.ReadAll`
   - `ioutil.NopCloser` → `io.NopCloser`
   - `ioutil.Discard` → `io.Discard`
   - `ioutil.ReadFile` → `os.ReadFile`
   - `ioutil.WriteFile` → `os.WriteFile`
   - `ioutil.ReadDir` → `os.ReadDir` (note: returns `[]os.DirEntry` instead of `[]fs.FileInfo`; call `entry.Info()` if `FileInfo` is needed)
   - `ioutil.TempDir` → `os.MkdirTemp`
   - `ioutil.TempFile` → `os.CreateTemp`
   - Validation: `go build ./... && go test ./...` exits `0`.
   - Exit criteria: Zero `"io/ioutil"` imports remain.
2. Run `gofmt -w` / `go vet ./...` on touched files.
   - Validation: `rg "io/ioutil"` returns zero matches.
   - Exit criteria: Clean diff with passing tests.

## Validation

- Run `go vet ./...` and `go test ./...`.
- Confirm `rg "io/ioutil"` returns zero matches.

## Rollback

Revert the single replacement commit.

## Research

- [Go 1.16 Release Notes — `io/ioutil`](https://go.dev/doc/go1.16) - checked 2026-12-30 (official `io/ioutil` deprecation and exact replacements)
