---
id: failure-to-thiserror-anyhow
title: Migrate deprecated failure/error-chain to thiserror and anyhow
description: Replace deprecated Rust error crates (failure, error-chain) with thiserror for libraries and anyhow for applications.
ecosystem: rust
category: library
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - rust
  - errors
  - thiserror
  - anyhow
  - migration
source:
  name: failure
  versionRange: "*"
target:
  name: thiserror-anyhow
  versionRange: "*"
applicability:
  files:
    - Cargo.toml
  indicators:
    - "failure"
    - "error-chain"
    - "error_chain!"
validation:
  commands:
    - cargo test
rollback:
  strategy: Revert error-type migration commits back to failure/error-chain while keeping error-case tests.
relatedRecipes:
  - rust-edition-2021-to-2024
---

# Migrate Deprecated `failure` / `error-chain` to `thiserror` and `anyhow`

## Summary

`failure` and `error-chain` are deprecated and predate modern `std::error::Error`
ergonomics. Use **`thiserror`** for library crates exposing structured error
enums, and **`anyhow`** for binary/application crates propagating contextual
errors.

## When to Use

- `Cargo.toml` depends on `failure` or `error-chain`.

## Pre-checks

- Classify each crate as a **library** (use `thiserror`) or **application/binary** (use `anyhow`).
- Pin tests verifying error messages, error variants, and context chains (`T-001`).

## Risks

- Changing public library error types is a semver-breaking API change for downstream callers.
- Dropping `.context(...)` messages loses diagnostic detail if not ported via `anyhow::Context`.

## Migration Steps

1. For **library crates**: add `thiserror`, replace `#[derive(Fail)]` / `error_chain!` blocks with `#[derive(Debug, thiserror::Error)]`, `#[error("...")]`, and `#[from]`/`#[source]`.
   - Validation: `cargo test` passes and public error matching tests succeed.
   - Exit criteria: Zero `failure`/`error_chain` types remain in public APIs.
2. For **application crates**: add `anyhow`, replace `failure::Error` / `Result<T, failure::Error>` with `anyhow::Error` / `anyhow::Result<T>`, and import `anyhow::Context` for `.context(...)` / `.with_context(...)`.
   - Validation: `cargo test` exits `0`.
   - Exit criteria: Context chains match expected error output.
3. Remove `failure` and `error-chain` from `Cargo.toml` and verify with `cargo tree`.
   - Validation: `cargo test --all-targets` passes cleanly.
   - Exit criteria: Legacy error crates completely removed.

## Validation

- Run `cargo test --all-targets`.
- Confirm `failure` and `error-chain` are absent from `Cargo.toml`.

## Rollback

Revert the crate error migration commit while preserving error-path unit tests.

## Research

- [`thiserror` Documentation](https://docs.rs/thiserror/latest/thiserror/) - checked 2026-12-30 (structured `std::error::Error` derive macro)
- [`anyhow` Documentation](https://docs.rs/anyhow/latest/anyhow/) - checked 2026-12-30 (application error type and `Context` trait)
