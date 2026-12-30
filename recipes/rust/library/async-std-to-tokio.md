---
id: async-std-to-tokio
title: Migrate async-std to Tokio
description: Replace unmaintained async-std runtime, tasks, channels, and async I/O primitives with Tokio incrementally behind integration tests.
ecosystem: rust
category: library
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - rust
  - async
  - tokio
  - migration
source:
  name: async-std
  versionRange: "*"
target:
  name: tokio
  versionRange: "1.x"
applicability:
  files:
    - Cargo.toml
  indicators:
    - "async-std"
    - "async_std::"
validation:
  commands:
    - cargo test
rollback:
  strategy: Revert the runtime and crate swap commits back to async-std while preserving async integration tests.
relatedRecipes:
  - branch-by-abstraction
  - rust-edition-2021-to-2024
---

# Migrate `async-std` to `Tokio`

## Summary

`Tokio` is the dominant maintained async runtime in Rust. Migrating from
`async-std` swaps the executor (`#[tokio::main]`), task spawning, timers, sync
primitives, and async I/O traits (`futures::io` vs `tokio::io`).

## When to Use

- `Cargo.toml` depends on `async-std`.
- Adopting crates in the Tokio ecosystem (`axum`, `tonic`, `reqwest`, `sqlx`).

## Pre-checks

- Audit dependencies expecting `async-std` vs `tokio` vs runtime-agnostic `futures`.
- Pin async integration tests covering timeouts, cancellation, shutdown signals, and I/O (`T-001`).

## Risks

- Running both `async-std` and `tokio` executors simultaneously wastes threads and can panic when a Tokio-only API runs outside a Tokio runtime context.
- `tokio::io::AsyncRead`/`AsyncWrite` traits differ from `futures::io` (`async-std` re-exports); compatibility shims (`tokio-util::compat`) may be needed at boundaries.
- `tokio::sync::Mutex` and `async_std::sync::Mutex` have different fairness and cancellation semantics.

## Migration Steps

1. Add `tokio` (with required feature flags: `rt-multi-thread`, `macros`, `fs`, `net`, `time`, `sync`, `io-util`) and switch entrypoints (`#[tokio::main]`, `#[tokio::test]`).
   - Validation: `cargo build` succeeds.
   - Exit criteria: Root executor boots under Tokio.
2. Replace `async_std::task::spawn`/`sleep` with `tokio::spawn`/`tokio::time::sleep`, `async_std::fs`/`net` with `tokio::fs`/`net`, and `async_std::sync` with `tokio::sync`.
   - Validation: `cargo test` passes after each migrated module.
   - Exit criteria: Zero `async_std::` calls remain in application code.
3. Remove `async-std` from `Cargo.toml` and run `cargo test --all-targets`.
   - Validation: `cargo tree -i async-std` shows no direct dependency.
   - Exit criteria: Single Tokio runtime in use.

## Validation

- Run `cargo test --all-targets` and verify shutdown, timeout, and cancellation behavior.
- Run `cargo tree -i async-std` to confirm clean removal.

## Rollback

Revert the executor and module conversion commits together back to `async-std`.

## Research

- [Tokio Official Documentation](https://tokio.rs/) - checked 2026-12-30 (official Tokio runtime, I/O, and task APIs)
