---
id: dart-2-to-3-null-safety
title: Migrate Dart 2 to Dart 3 Sound Null Safety
description: Upgrade legacy Dart/Flutter 2 projects to Dart 3 with sound null safety, updating pubspec SDK constraints and dependencies first.
ecosystem: dart
category: language
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - dart
  - flutter
  - null-safety
  - upgrade
source:
  name: dart
  versionRange: "2.x"
target:
  name: dart
  versionRange: "3.x"
applicability:
  files:
    - pubspec.yaml
  indicators:
    - "sdk: '>=2."
    - 'sdk: ">=2.'
validation:
  commands:
    - dart analyze
    - dart test
rollback:
  strategy: Revert pubspec.yaml, pubspec.lock, and null-safety migration commits back to the Dart 2 baseline tag.
relatedRecipes:
  - two-hats-refactoring-discipline
---

# Migrate Dart 2 to Dart 3 Sound Null Safety

## Summary

Dart 3 requires **100% sound null safety** — unsound null safety (`--no-sound-null-safety`)
is completely removed. Upgrade dependencies first on Dart `2.19` so every
package supports null safety, migrate application code, then bump the SDK
constraint to Dart `3.x`.

## When to Use

- `pubspec.yaml` specifies a Dart `2.x` SDK constraint or relies on `--no-sound-null-safety`.

## Pre-checks

- Confirm baseline tests pass and upgrade to Dart `2.19` (final Dart 2 release).
- Audit every dependency in `pubspec.yaml` for null-safe releases.
- If using Flutter, check Flutter breaking-changes guide alongside the Dart hop.

## Risks

- Unmaintained non-null-safe packages block Dart 3 completely until replaced or forked.
- Overusing `!` bang operators during migration converts compile-time null checks into runtime `Null check operator used on a null value` crashes.

## Migration Steps

1. Upgrade all packages in `pubspec.yaml` to null-safe versions on Dart `2.19`.
   - Validation: `dart pub outdated --mode=null-safety` shows all dependencies migrated.
   - Exit criteria: Zero non-null-safe dependencies remain.
2. Add nullability types (`?`, `late`, `required`) and explicit guards across `lib/` and `test/` (avoid blind `!` assertions).
   - Validation: `dart analyze && dart test` exits `0` with sound null safety enabled.
   - Exit criteria: Zero analyzer errors under sound null safety.
3. Update `pubspec.yaml` SDK constraint to `>=3.0.0 <4.0.0` (or target 3.x), remove any `--no-sound-null-safety` CI flags, and run full tests.
   - Validation: `dart --version`, `dart analyze`, and `dart test` (or `flutter test`) exit `0`.
   - Exit criteria: Project runs cleanly on Dart 3.

## Validation

- Run `dart analyze` and `dart test` (or `flutter test`).
- Confirm zero `--no-sound-null-safety` flags remain in scripts/CI.

## Rollback

Revert `pubspec.yaml`, `pubspec.lock`, and null-safety edits back to the Dart 2
tag.

## Research

- [Dart Documentation — Sound Null Safety](https://dart.dev/null-safety) - checked 2026-12-30 (official Dart null-safety migration guidance)
- [Flutter — Breaking Changes & Release Notes](https://docs.flutter.dev/release/breaking-changes) - checked 2026-12-30 (companion Flutter upgrade notes)
