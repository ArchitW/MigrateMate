---
id: rust-edition-2018-to-2021
title: Migrate Rust Edition 2018 to Edition 2021
description: Upgrade Cargo crates from Rust 2018 edition to 2021 using cargo fix --edition, handling disjoint closure captures and prelude changes.
ecosystem: rust
category: language
risk: low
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
  versionRange: "2018"
target:
  name: rust-edition
  versionRange: "2021"
applicability:
  files:
    - Cargo.toml
  indicators:
    - 'edition = "2018"'
validation:
  commands:
    - cargo test
rollback:
  strategy: Revert the cargo fix --edition commit and restore edition = "2018" in Cargo.toml.
relatedRecipes:
  - rust-edition-2021-to-2024
---

# Migrate Rust Edition 2018 to Edition 2021

## Summary

Rust editions are opt-in per crate in `Cargo.toml` and maintain full
cross-edition interoperability. Use `cargo fix --edition` to apply automated
compatibility fixes (disjoint closure captures, `TryFrom`/`TryInto`/`FromIterator`
in the prelude, `panic!` formatting, and `IntoIterator` for arrays).

## When to Use

- `Cargo.toml` declares `edition = "2018"`.

## Pre-checks

- Confirm a clean Git working tree and passing `cargo test`.
- Check MSRV (minimum supported Rust version) meets Rust `1.56+`.

## Risks

- Disjoint closure captures change drop order in rare cases when closures touch fields holding locks or RAII guards.
- New prelude traits (`TryFrom`, `TryInto`, `FromIterator`) can introduce method-resolution ambiguities with custom trait methods of the same name.

## Migration Steps

1. Run `cargo fix --edition --allow-dirty` (on a clean branch) or `cargo fix --edition` to rewrite edition-2021 incompatibilities automatically.
   - Validation: Review `git diff` for closure capture and `panic!` edits.
   - Exit criteria: `cargo fix --edition` completes with zero errors.
2. Update `edition = "2021"` in `Cargo.toml` (per crate or workspace package).
   - Validation: `cargo build --all-targets && cargo test` exits `0`.
   - Exit criteria: Crate builds and passes tests on Rust 2021 edition.

## Validation

- Run `cargo test` and `cargo clippy --all-targets`.
- Verify `Cargo.toml` specifies `edition = "2021"`.

## Rollback

Revert the edition bump and `cargo fix` commit together.

## Research

- [The Rust Edition Guide](https://doc.rust-lang.org/edition-guide/) - checked 2026-12-30 (official Rust 2018→2021 migration guide and `cargo fix --edition`)
