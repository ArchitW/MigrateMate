---
id: junit-4-to-5
title: Migrate JUnit 4 to JUnit 5 (Jupiter)
description: Migrate JUnit 4 test suites incrementally to JUnit 5 using junit-vintage-engine so old and new tests run side by side.
ecosystem: java
category: testing
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - java
  - junit
  - testing
  - migration
source:
  name: junit
  versionRange: "4.x"
target:
  name: junit-jupiter
  versionRange: "5.x"
applicability:
  files:
    - pom.xml
    - build.gradle
    - build.gradle.kts
  indicators:
    - "org.junit.Test"
    - "org.junit.runner.RunWith"
validation:
  commands:
    - mvn test
rollback:
  strategy: Revert converted test files; junit-vintage-engine keeps remaining JUnit 4 tests running safely.
relatedRecipes:
  - java-8-to-17
  - spring-boot-2-to-3
---

# Migrate JUnit 4 to JUnit 5 (Jupiter)

## Summary

JUnit 5 (Jupiter) replaces JUnit 4 annotations, runners, and rules with the
extension model (`@ExtendWith`). By adding `junit-vintage-engine` alongside
`junit-jupiter`, existing JUnit 4 tests continue running unchanged while you
migrate test classes one package at a time.

## When to Use

- Tests import `org.junit.Test`, `@Before`, `@After`, `@RunWith`, or `@Rule`.
- Upgrading build/framework stacks (such as Spring Boot 3) where JUnit 5 is the default test engine.

## Pre-checks

- Confirm baseline tests pass and record total test count (to verify zero tests are silently skipped after migration).
- Verify Maven Surefire / Gradle `useJUnitPlatform()` supports JUnit Platform.
- Check for custom `@RunWith` runners or `@Rule` implementations needing Jupiter `@ExtendWith` equivalents.
- Create a migration branch and baseline tag.

## Risks

- Forgetting `useJUnitPlatform()` (Gradle) or an older Surefire plugin can silently run **zero** Jupiter tests while exiting `0`.
- Assertions parameter order changed: in JUnit 5, the optional failure message is the **last** argument (in JUnit 4 it was the first).
- `@Test(expected = ...)` is removed; use `assertThrows(...)`.
- `@Before` / `@After` / `@BeforeClass` / `@AfterClass` map to `@BeforeEach` / `@AfterEach` / `@BeforeAll` / `@AfterAll`.

## Migration Steps

1. Record baseline test count and pass/fail status on JUnit 4.
   - Validation: `mvn test` or `./gradlew test` passes; test count recorded.
   - Exit criteria: Baseline test count captured to detect silently dropped tests.
2. Add `junit-jupiter` and `junit-vintage-engine`, and configure Surefire / Gradle `useJUnitPlatform()`.
   - Validation: `mvn test` or `./gradlew test` runs the exact same test count on JUnit Platform.
   - Exit criteria: JUnit 4 tests run under Vintage Engine cleanly.
3. Convert test classes package by package (OpenRewrite can automate most annotation and assertion swaps): replace `org.junit.Test` → `org.junit.jupiter.api.Test`, lifecycle annotations, `assertThrows`, and `@RunWith`/`@Rule` → `@ExtendWith`.
   - Validation: Test count remains equal or higher after each converted package.
   - Exit criteria: Zero `@Test(expected = ...)` or unverified message-argument inversions remain.
4. Remove `junit-vintage-engine` and `junit:junit` once zero JUnit 4 imports remain.
   - Validation: `rg "import org\\.junit\\.(Test|Before|After|Assert|runner|Rule)"` returns zero matches; `mvn test` exits `0`.
   - Exit criteria: Full suite runs solely on JUnit Jupiter.

## Validation

- Confirm executed test count matches or exceeds the JUnit 4 baseline.
- Confirm `junit:junit` and `junit-vintage-engine` are removed from dependencies.

## Rollback

Revert only the failing test-class conversion commit; Vintage Engine keeps
unmigrated tests green.

## Research

- [JUnit 5 User Guide — Migrating from JUnit 4](https://junit.org/junit5/docs/current/user-guide/) - checked 2026-12-30 (official JUnit 4→5 annotations, extensions, and Vintage Engine guidance)
- [OpenRewrite Documentation](https://docs.openrewrite.org/) - checked 2026-12-30 (automated JUnit 4→5 recipes)
