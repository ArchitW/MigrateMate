---
id: rust-edition-2021-to-2024
title: Migrate Rust Edition 2021 to Edition 2024
description: Upgrade Cargo crates from Rust 2021 edition to 2024 using cargo fix --edition, reviewing unsafe_op_in_unsafe_fn, gen keyword, and lifetime capture changes.
ecosystem: rust
category: language
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - rust
  - edition
  - cargo
  - upgrade
source:
  name: rust-edition
  versionRange: "2021"
target:
  name: rust-edition
  versionRange: "2024"
applicability:
  files:
    - Cargo.toml
  indicators:
    - 'edition = "2021"'
validation:
  commands:
    - cargo test
rollback:
  strategy: Revert the cargo fix --edition and Cargo.toml edition commits back to Rust 2021.
relatedRecipes:
  - rust-edition-2018-to-2021
---

# Migrate Rust Edition 2021 to Edition 2024

## Summary

Rust 2024 edition brings stricter `unsafe` hygiene (`unsafe_op_in_unsafe_fn`
warn-by-default), `extern` block safety requirements, RPIT lifetime capture
rules, temporary scope adjustments, and reserves `gen` as a keyword. Use
`cargo fix --edition` on a clean branch first, then bump `edition = "2024"`.

## When to Use

- `Cargo.toml` declares `edition = "2021"`.
- Toolchain meets Rust 2024 edition requirements.

## Pre-checks

- Confirm clean Git tree and passing `cargo test`.
- Check workspace MSRV and CI toolchain versions.

## Risks

- `gen` becomes a reserved keyword (escape as `r#gen` or rename identifiers).
- Temporary drop scopes in `if let` / tail expressions can alter lock/drop ordering.
- `unsafe extern` blocks and explicit `unsafe {}` blocks inside `unsafe fn` require review.
- `std::env::set_var` and `remove_var` become `unsafe` functions in Rust 2024.

## Migration Steps

1. Run `cargo fix --edition` on a clean branch and inspect every diff — especially `unsafe` blocks, `r#gen` renames, and lifetime capture annotations (`use<...>`).
   - Validation: `cargo fix --edition` succeeds cleanly.
   - Exit criteria: Automated compatibility fixes reviewed manually.
2. Update `edition = "2024"` in `Cargo.toml` and run tests including all features/targets.
   - Validation: `cargo test --all-targets && cargo clippy --all-targets` exits `0`.
   - Exit criteria: Full suite passes on Rust 2024 edition.

## Validation

- Run `cargo test --all-targets` and verify zero edition errors.
- Audit any newly marked `unsafe` calls (`set_var` / `extern` blocks) for soundness.

## Rollback

Revert the edition bump and `cargo fix` commit together to return to `edition = "2021"`.

## Research

- [The Rust Edition Guide — Rust 2024](https://doc.rust-lang.org/edition-guide/) - checked 2026-12-30 (official Rust 2024 edition changes and `cargo fix --edition` workflow)
