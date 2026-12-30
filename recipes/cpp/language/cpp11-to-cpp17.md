---
id: cpp11-to-cpp17
title: Upgrade C++11 / C++14 Codebase to C++17
description: Move a C++11/14 project to C++17 cleanly by auditing removed legacy features (auto_ptr, register, dynamic exception specs) and enabling sanitizers.
ecosystem: cpp
category: language
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - cpp
  - cpp17
  - upgrade
  - migration
source:
  name: cpp
  versionRange: "11-14"
target:
  name: cpp
  versionRange: "17"
applicability:
  files:
    - CMakeLists.txt
    - Makefile
  indicators:
    - "CMAKE_CXX_STANDARD 11"
    - "CMAKE_CXX_STANDARD 14"
    - "-std=c++11"
    - "-std=c++14"
validation:
  commands:
    - cmake --build build
rollback:
  strategy: Revert the C++17 standard flag and compiler-flag commit back to C++11/14.
relatedRecipes:
  - autotools-make-to-cmake
---

# Upgrade C++11 / C++14 Codebase to C++17

## Summary

C++17 removes several deprecated constructs (`std::auto_ptr`, `register`
storage class, dynamic exception specifications `throw(T)`, `std::random_shuffle`,
trigraphs) while adding standard `std::optional`, `std::variant`,
`std::string_view`, and `std::filesystem`. Clear removed constructs first,
then switch the standard flag (`-std=c++17` / `CMAKE_CXX_STANDARD 17`).

## When to Use

- Build files compile with `-std=c++11`, `-std=c++14`, or `CMAKE_CXX_STANDARD 11/14`.

## Pre-checks

- Confirm baseline build and tests pass on C++11/14.
- Verify target compilers (GCC, Clang, MSVC) and third-party libraries support C++17.
- Scan for `auto_ptr`, `random_shuffle`, `register `, and `throw(` dynamic exception specifications.

## Risks

- ABI differences between C++11/14 and C++17 can break prebuilt binary dependencies if rebuilt inconsistently.
- Removing `auto_ptr` or `throw(...)` without tests risks changing ownership or exception-termination semantics.

## Migration Steps

1. Replace removed features while still building under C++11/14 (`std::auto_ptr` → `std::unique_ptr`, `std::random_shuffle` → `std::shuffle`, `throw()` → `noexcept`, remove `register`).
   - Validation: Build and tests pass on C++11/14.
   - Exit criteria: Zero removed C++17 constructs remain in source files.
2. Switch compiler standard to C++17 (`CMAKE_CXX_STANDARD 17` / `-std=c++17`), rebuild all targets and dependencies, and run tests with ASan/UBSan if available.
   - Validation: Build and test suite exit `0` under C++17.
   - Exit criteria: Clean C++17 build and green tests (keep new C++17 feature adoption in a separate follow-up PR).

## Validation

- Confirm build passes with `-std=c++17` / `CMAKE_CXX_STANDARD 17` and tests pass cleanly.

## Rollback

Revert the standard-flag commit back to C++11/14; replacement of `auto_ptr` and
`noexcept` remains valid.

## Research

- [ISO C++ — The Standard](https://isocpp.org/std/the-standard) - checked 2026-12-30 (official ISO C++ standard reference)
