---
id: java-17-to-21
title: Upgrade Java 17 LTS to Java 21 LTS
description: Upgrade a Java 17 LTS project to Java 21 LTS, handling updated compiler/plugin requirements, deprecation removals, and optional virtual thread readiness.
ecosystem: java
category: runtime
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: eclipse-temurin
  cycle: "21"
tags:
  - java
  - jdk
  - runtime
  - lts
  - upgrade
source:
  name: java
  versionRange: "17"
target:
  name: java
  versionRange: "21"
applicability:
  files:
    - pom.xml
    - build.gradle
    - build.gradle.kts
  indicators:
    - "<maven.compiler.source>17"
    - "<java.version>17"
    - "JavaVersion.VERSION_17"
validation:
  commands:
    - mvn test
rollback:
  strategy: Revert the JDK 21 version, container image, and toolchain commits to Java 17 LTS.
relatedRecipes:
  - java-8-to-17
  - spring-boot-2-to-3
---

# Upgrade Java 17 LTS to Java 21 LTS

## Summary

Java 21 LTS (Temurin EOL `2031-09-30`) is a smoother jump than `8→17`. Primary
work is upgrading bytecode-inspecting tooling (Lombok, Gradle, Maven plugins,
ASM/Mockito), validating `Thread.stop` / removed legacy APIs, and confirming
container/base images. Adopt Java 21 features (virtual threads, sequenced
collections, pattern matching for `switch`) in a **separate** PR after cutover.

## When to Use

- Project builds and runs on Java `17` LTS.
- Ready to move runtime and CI to Java `21` LTS (Java `25` LTS is also available through `2033-09-30`).

## Pre-checks

- Confirm baseline tests pass on Java 17.
- Verify Maven/Gradle wrapper, Lombok, SpotBugs, Checkstyle, Jacoco, and Mockito versions support Java 21 bytecode.
- Audit third-party libraries for deprecated APIs removed in JDK 18–21 (`Thread.stop()`, legacy security/GC flags, dynamic agent loading warnings).
- Create a migration branch and baseline tag.

## Risks

- Older Gradle/Lombok/annotation-processor versions fail to compile under JDK 21.
- Libraries using `SequencedCollection` method names (`getFirst()`, `getLast()`, `reversed()`) can cause overload conflicts in rare cases.
- Dynamic agent loading emits warnings in JDK 21 (prepare for stricter defaults in future releases).
- Adopting virtual threads inside synchronized blocks can pin carrier threads under JDK 21.

## Migration Steps

1. Pin a clean branch and tag the Java 17 baseline.
   - Validation: `mvn test` or `./gradlew test` passes on JDK 17.
   - Exit criteria: Rollback baseline is recorded.
2. Upgrade build tools and bytecode-sensitive dependencies (Lombok, Mockito, Jacoco, Gradle/Maven plugins) while still running on JDK 17.
   - Validation: Full build and tests pass on JDK 17.
   - Exit criteria: Toolchain supports JDK 21 bytecode.
3. Update `pom.xml`/`build.gradle*`, `.java-version`, Dockerfile, and CI workflows to Java 21 LTS and run the full test suite.
   - Validation: `java -version` reports `21`; `mvn test` or `./gradlew test` exits `0`.
   - Exit criteria: All tests, builds, and staging smoke checks pass on Java 21 LTS.
4. Keep virtual threads and new syntax adoption in a separate follow-up PR (Two-Hats discipline).

## Validation

- Confirm `java -version` reports `21.x` locally, in CI, and in production containers.
- Run `mvn test` (or `./gradlew test`) and staging smoke checks.
- Review startup logs for agent-loading or deprecation warnings.

## Rollback

Revert the JDK 21 toolchain and Dockerfile commits and redeploy the Java 17
artifact.

## Research

- [Oracle — JDK 21 Migration Guide](https://docs.oracle.com/en/java/javase/21/migrate/) - checked 2026-12-30 (official JDK 17→21 incompatibilities and removals)
- [endoflife.date — Eclipse Temurin](https://endoflife.date/eclipse-temurin) - checked 2026-12-30 (JDK 21 LTS EOL `2031-09-30`, JDK 25 LTS EOL `2033-09-30`)
- [OpenRewrite Documentation](https://docs.openrewrite.org/) - checked 2026-12-30 (automated Java 17→21 recipes)
