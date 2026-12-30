---
id: objc-to-swift-interop
title: Migrate Objective-C to Swift Incrementally via Interop
description: Convert Objective-C classes to Swift one module/class at a time using bridging headers, nullability annotations, and XCTest guards.
ecosystem: swift
category: language
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - swift
  - objc
  - ios
  - migration
source:
  name: objc
  versionRange: "*"
target:
  name: swift
  versionRange: "*"
applicability:
  files:
    - Package.swift
    - Podfile
  indicators:
    - "@interface"
    - "@implementation"
    - ".xcodeproj"
validation:
  commands:
    - swift test
rollback:
  strategy: Revert the converted class back to .h/.m; Swift/Objective-C interoperability keeps sibling files unchanged.
relatedRecipes:
  - strangler-fig-migration
---

# Migrate Objective-C to Swift Incrementally via Interop

## Summary

Swift and Objective-C interoperate cleanly inside the same target. Convert
**one class at a time** (leaf models and helpers first) using nullability
annotations (`NS_ASSUME_NONNULL_BEGIN`), the bridging header, and generated
`-Swift.h` headers rather than attempting a big-bang rewrite.

## When to Use

- Apple-platform app contains `.h`/`.m` Objective-C files alongside Swift (or plans to adopt Swift).

## Pre-checks

- Confirm baseline build and `XCTest` suite pass.
- Add `NS_ASSUME_NONNULL_BEGIN` / `nullable` annotations to Objective-C headers called from Swift so types bridge cleanly instead of implicitly unwrapped optionals.

## Risks

- Objective-C categories, preprocessor macros, and C++ (`.mm`) files do not bridge directly to Swift.
- Missing nullability annotations surface as runtime crashes when Swift unwraps unexpected `nil` values.

## Migration Steps

1. Add/verify nullability annotations on headers of Objective-C classes consumed by Swift.
   - Validation: Target builds with zero nullability warnings and tests pass.
   - Exit criteria: Clean Swift-facing contracts.
2. Convert one leaf class (`.h`/`.m` → `.swift`), expose `@objc` members only where Objective-C callers still reference them, and import `<Target>-Swift.h` in remaining `.m` callers.
   - Validation: Build and tests pass across both Swift and Objective-C callers.
   - Exit criteria: Converted class behaves identically with zero crashes.
3. Repeat class by class; remove bridging headers once zero Objective-C files remain.

## Validation

- Confirm target builds and all tests pass on both simulator/CI platforms.

## Rollback

Revert only the failing class conversion commit; Objective-C and Swift coexist
safely in the same target.

## Research

- [Swift Official Documentation](https://www.swift.org/documentation/) - checked 2026-12-30 (official Swift language and Objective-C interoperability documentation)
