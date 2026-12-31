---
id: c99-to-rust
title: Port C99 Codebase Incrementally to Rust via FFI Strangler Fig
description: Port legacy C99 translation units to Rust one unit at a time behind a #[repr(C)] FFI boundary, golden-master oracles, and unsafe audits.
ecosystem: c
category: language
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-31"
kind: port
port:
  strategy: strangler-fig-ffi
  boundary: ffi
  oracle: cli-golden-master
tags:
  - c
  - c99
  - rust
  - ffi
  - port
source:
  name: c
  versionRange: "c99"
target:
  name: rust
  versionRange: "*"
applicability:
  files:
    - Makefile
    - CMakeLists.txt
    - compile_commands.json
  indicators:
    - "-std=c99"
    - "c99"
    - "gnu99"
validation:
  commands:
    - cargo test
    - cargo clippy --all-targets
rollback:
  strategy: Switch the C linker/Makefile target or feature flag back to the original C translation unit while keeping the Rust crate isolated.
relatedRecipes:
  - strangler-fig-migration
  - golden-master-approval-testing
  - dual-run-verification
  - feature-flag-cutover
  - autotools-make-to-cmake
---

# Port C99 Codebase Incrementally to Rust via FFI Strangler Fig

> **Verification Evidence:** Promoted to `status: stable` after executing the
> C99 → Rust port stack end to end on [`examples/c99-port-demo/`](../../../examples/c99-port-demo/CASE-STUDY.md)
> (`4/4` zero-normalizer oracles verified `equivalent`, ASan/UBSan clean,
> phase-ordering negative gate verified, `P-001` and `P-002` passed
> `verify_checkpoint`; `decommission` documented, not executed).

## Summary

Port a C99 codebase to Rust **one unit at a time** behind a stable C ABI
(`#[repr(C)]`, `extern "C"`) using the Strangler Fig pattern
(`strangler-fig-migration`). Keep the existing C build green throughout, pin
observable behavior with golden masters before rewriting code, and separate
parity porting from idiomatic Rust refactoring (`Two-Hats` discipline).

Target-side Cargo commands in this recipe are explicit guidance from this
recipe, not auto-detected by a deep Rust analyzer.

## When to Use

- A C99 repository (`-std=c99` / `gnu99` / `CMAKE_C_STANDARD 99`) needs
  incremental memory-safety modernization without a big-bang rewrite.
- `map_dependencies` shows distinct translation units and header/source pairs
  where leaf units can be replaced first.
- Full C++ semantics (namespaces, templates, `using` declarations) are out of
  scope for this recipe.

## Pre-checks

1. **Run sanitizers on C FIRST (before capturing golden masters).**
   Compile and run the existing C test suite or representative CLI inputs with
   AddressSanitizer and UndefinedBehaviorSanitizer (`-fsanitize=address,undefined`
   on Clang/GCC). Fixing undefined behavior before capture prevents baking C
   memory bugs into golden masters as "expected" behavior.
2. **Generate a port map.**
   Run `generate_port_plan(repoPath, targetEcosystem: "rust")` to partition
   units, co-port unguarded cycles, keep guarded header cycles independent, and
   emit draft FFI boundary contracts (`contracts/<unit>.md`).
3. **Capture boundary golden masters.**
   Use `capture_golden_master` (`confirmed: true`) at CLI or boundary-harness
   entrypoints with declared normalizers (timestamps, paths, random IDs).
   Qualifying oracles satisfy the per-ticket port test-first gate.
4. **Verify existing toolchain.**
   Confirm both the C build/test suite and a local Rust toolchain (`cargo`) are
   available before modifying unit code.

## Optional First Step: `c2rust` Transpilation (Not the Strategy)

`c2rust transpile` can mechanically produce Rust from `compile_commands.json`,
but **transpilation alone does NOT yield memory safety**:

- Its output is heavily `unsafe` Rust mirroring the original C pointers, raw
  casts, and undefined-behavior assumptions (Emre et al., OOPSLA 2021).
- Use `c2rust` only as a temporary scaffolding step if a unit is large, then
  immediately run an **unsafe audit** (`cargo geiger`, `cargo clippy`, and
  `cargo miri test` where applicable) and safe-ify internals in separate
  Two-Hats tickets after parity holds.

## Interop Mechanics (`#[repr(C)]` and Binding Direction)

- **Cargo workspace alongside existing build:** Place a `Cargo.toml`
  workspace next to the existing `Makefile` or `CMakeLists.txt` compiling the
  ported unit as a `staticlib` (or `cdylib`) linked into the C binary.
- **`cc` / `build.rs` (when Rust drives the build):** Use the `cc` crate inside
  `build.rs` to compile remaining C sources into a static library linked by
  Cargo.
- **Binding generation direction:**
  - **`bindgen`** generates **Rust FFI bindings from C headers** (use when Rust
    calls into legacy C).
  - **`cbindgen`** generates **C headers from Rust `#[no_mangle] extern "C"`
    items** (use when legacy C calls into newly ported Rust).
- **ABI & ownership rules:**
  - Annotate shared structs/enums crossing the boundary with `#[repr(C)]`.
  - Document ownership explicitly for every returned pointer (caller frees via
    an exported Rust destructor function — never free Rust allocations with C
    `free()` or vice versa).
  - Catch panics at the FFI boundary (`std::panic::catch_unwind`) or abort
    cleanly; never unwind across `extern "C"`.

## Migration Steps (Per Unit)

1. **Dual-Run (`P-XXX`, `dual-run`).**
   Implement the unit in Rust behind the `contracts/<unit>.md` FFI signature
   (draft, human-verified first). Run both C and Rust on identical inputs.
   - *Validation:* `cargo test` and `verify_equivalence` comparing the Rust
     harness against the frozen golden-master oracle.
   - *Exit criterion:* `verify_equivalence` returns `equivalent` for oracle
     `<oracle-id-for-unit>` with zero unexplained diffs.
   - *Rollback:* Disable the FFI switch / revert the Cargo link step; the C
     unit remains compiled and unchanged.

2. **Cutover (`P-XXX`, `cutover`).**
   Link the C callers to the Rust `staticlib` behind a build or runtime flag
   (`feature-flag-cutover`). Practice one rollback toggle back to the C unit
   before completing cutover.
   - *Validation:* `cargo clippy --all-targets`, `cargo test`, existing C test
     command, and `verify_equivalence` on the linked binary.
   - *Exit criterion:* `verify_equivalence` returns `equivalent` for oracle
     `<oracle-id-for-unit>` on the cutover binary after rollback drill.
   - *Rollback:* Flip the link/feature flag back to the original C object file.

3. **Decommission (`P-XXX`, `decommission`).**
   After soak completes, remove the retired C source file, dead branch/flag,
   and obsolete bridge code in a dedicated cleanup commit. Keep parity porting
   and idiomatic Rust refactoring (`unsafe` removal) in **separate** Two-Hats
   tickets.
   - *Validation:* Run `cargo test`, `cargo geiger`, `cargo miri test` (when
     supported for the unit), and `verify_equivalence`.
   - *Exit criterion:* `verify_equivalence` returns `equivalent` for oracle
     `<oracle-id-for-unit>`, zero active references to the retired C unit
     remain, and `unsafe` blocks are inventoried for follow-up hardening.
   - *Rollback:* Restore the retired C translation unit from version control
     and re-enable its `Makefile`/`CMakeLists.txt` entry.

## Validation

- Source C side: ASan/UBSan clean before capture (`-fsanitize=address,undefined`).
- Rust unit side: `cargo test`, `cargo clippy --all-targets`, `cargo geiger`
  for `unsafe` inventory, and `cargo miri test` where applicable.
- Equivalence gate: `verify_equivalence` reports `equivalent` with a fresh
  (non-stale) verification report against the frozen oracle.

## Rollback

Each phase stays reversible at the C link/Makefile/CMake boundary or feature
flag until the unit's `decommission` ticket completes. Keep the original C
translation unit in version control until `verify_equivalence` passes post-cutover.

## Research

- [C2Rust GitHub Repository (Immunant)](https://github.com/immunant/c2rust) - checked 2026-12-31 (c2rust architecture and unsafe-Rust output caveats)
- [C2Rust Manual](https://c2rust.com/manual/) - checked 2026-12-31 (`compile_commands.json` workflow and transpilation steps)
- [The Rustonomicon — FFI](https://doc.rust-lang.org/nomicon/ffi.html) - checked 2026-12-31 (`#[repr(C)]`, `extern "C"`, unwinding, and ABI rules)
- [The Rust Book — Unsafe Rust](https://doc.rust-lang.org/book/ch20-01-unsafe-rust.html) - checked 2026-12-31 (unsafe boundary obligations and invariants)
- [Cargo Reference — Build Scripts](https://doc.rust-lang.org/cargo/reference/build-scripts.html) - checked 2026-12-31 (`build.rs` integration with native builds)
- [cc-rs Crate Repository](https://github.com/rust-lang/cc-rs) - checked 2026-12-31 (compiling C sources from `build.rs`)
- [rust-bindgen Repository](https://github.com/rust-lang/rust-bindgen) - checked 2026-12-31 (generating Rust FFI bindings from C headers)
- [cbindgen Repository](https://github.com/mozilla/cbindgen) - checked 2026-12-31 (generating C headers from Rust `extern "C"` exports)
- [Miri Repository](https://github.com/rust-lang/miri) - checked 2026-12-31 (undefined-behavior checking for unsafe Rust)
- [cargo-geiger Repository](https://github.com/geiger-rs/cargo-geiger) - checked 2026-12-31 (counting and auditing `unsafe` Rust usage)
- [Clang AddressSanitizer Docs](https://clang.llvm.org/docs/AddressSanitizer.html) - checked 2026-12-31 (C memory error detection before capture)
- [Clang UndefinedBehaviorSanitizer Docs](https://clang.llvm.org/docs/UndefinedBehaviorSanitizer.html) - checked 2026-12-31 (C UB detection before capture)
- [Memory Safety Overview](https://www.memorysafety.org/) - checked 2026-12-31 (background on memory-safety migration motivation)
- Peer-reviewed paper: Mehmet Emre, Ryan Schroeder, Kyle Dewey, and Ben Hardekopf, *"Translating C to Safer Rust"*, PACMPL 5 (OOPSLA 2021), Article 121, DOI: [https://doi.org/10.1145/3485498](https://doi.org/10.1145/3485498) (empirical evidence that direct C-to-Rust transpilation retains unsafe code and pointer aliasing hazards without targeted safe-ification).
