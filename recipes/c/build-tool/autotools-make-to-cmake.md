---
id: autotools-make-to-cmake
title: Migrate Autotools / Handwritten Makefile Builds to CMake
description: Move legacy C Makefile/Autotools builds to CMake incrementally while preserving compiler flags, install targets, and test runs.
ecosystem: c
category: build-tool
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - c
  - cmake
  - makefile
  - build
  - migration
source:
  name: autotools-make
  versionRange: "*"
target:
  name: cmake
  versionRange: ">=3.20"
applicability:
  files:
    - Makefile
    - configure.ac
    - CMakeLists.txt
  indicators:
    - "Makefile"
    - "configure.ac"
    - "AM_INIT_AUTOMAKE"
validation:
  commands:
    - cmake -B build
    - cmake --build build
rollback:
  strategy: Remove CMakeLists.txt and keep building with the existing Makefile/Autotools scripts until parity is confirmed.
relatedRecipes:
  - cpp11-to-cpp17
---

# Migrate Autotools / Handwritten `Makefile` Builds to `CMake`

## Summary

CMake provides cross-platform out-of-source builds, modern target-based
dependency propagation, and standard IDE/CI integration. Run `CMakeLists.txt`
**alongside** the existing `Makefile` or Autotools scripts until artifacts,
exported headers, and tests match exactly.

## When to Use

- C repository uses `configure.ac`, `Makefile.am`, or complex handwritten `Makefile` rules.

## Pre-checks

- Record baseline build outputs, compiler flags (`-Wall`, `-Wextra`, `-O*`, `-D*`), linked libraries, and test results.
- Audit custom code-generation steps and install paths.

## Risks

- Dropping subtle preprocessor defines or ABI flags silently alters runtime behavior.
- Replacing `configure` checks without mirroring platform feature probes breaks cross-platform builds.

## Migration Steps

1. Pin baseline build artifacts and test outputs from `make` / `./configure && make check`.
   - Validation: Legacy build and tests succeed cleanly.
   - Exit criteria: Baseline captured.
2. Add `CMakeLists.txt` defining target-scoped sources, `target_include_directories`, `target_compile_definitions`, and `find_package`/`pkg_check_modules` lookups while leaving legacy files intact.
   - Validation: `cmake -B build && cmake --build build` succeeds.
   - Exit criteria: CMake produces equivalent binaries/libraries.
3. Wire `ctest` (or existing test runner) and compare outputs, flags, and install layout against legacy `make`.
   - Validation: `ctest --test-dir build --output-on-failure` passes.
   - Exit criteria: Full parity verified in CI across target platforms.
4. Remove Autotools/legacy `Makefile` files in a separate cleanup commit.

## Validation

- Run `cmake -B build && cmake --build build && ctest --test-dir build --output-on-failure`.

## Rollback

Keep legacy build files until Step 4; revert or ignore `CMakeLists.txt` if any
target diverges.

## Research

- [CMake Official Documentation](https://cmake.org/cmake/help/latest/) - checked 2026-12-30 (official target-based CMake documentation)
