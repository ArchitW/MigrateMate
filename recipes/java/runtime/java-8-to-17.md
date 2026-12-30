---
id: java-8-to-17
title: Upgrade Java 8 to Java 17 LTS
description: Upgrade a legacy Java 8 codebase to Java 17 LTS in two hops (8→11→17), addressing JPMS encapsulation, removed JAXB/EE modules, and build plugins.
ecosystem: java
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: eclipse-temurin
  cycle: "17"
tags:
  - java
  - jdk
  - runtime
  - lts
  - upgrade
source:
  name: java
  versionRange: "8"
target:
  name: java
  versionRange: "17"
applicability:
  files:
    - pom.xml
    - build.gradle
    - build.gradle.kts
  indicators:
    - "<maven.compiler.source>1.8"
    - "<java.version>8"
    - "JavaVersion.VERSION_1_8"
validation:
  commands:
    - mvn test
rollback:
  strategy: Revert the JDK version, build plugin, and dependency bumps to the Java 8 baseline tag.
relatedRecipes:
  - java-17-to-21
  - javax-to-jakarta
  - spring-boot-2-to-3
---

# Upgrade Java 8 to Java 17 LTS

## Summary

Java 17 LTS (Temurin EOL `2029-01-31`) removes legacy Java EE modules (JAXB,
JAX-WS, JAF, CORBA) dropped in JDK 11 and strongly encapsulates JDK internals
by default (`--illegal-access=deny` removed). Hop cleanly from Java 8 → 11 → 17
and update Maven/Gradle plugins before changing application code.

## When to Use

- `pom.xml` or `build.gradle*` compiles for Java `1.8` / `8`.
- Runtime containers or CI jobs run JDK 8.

## Pre-checks

- Confirm baseline tests pass on Java 8 (`mvn test` or `./gradlew test`).
- Audit build plugins (`maven-compiler-plugin`, `maven-surefire-plugin`, Gradle wrapper) and bytecode tools (Lombok, Mockito, ByteBuddy, Jacoco) for JDK 17 support.
- Scan for `sun.*` / `com.sun.*` internal APIs and removed Java EE packages (`javax.xml.bind`, `javax.activation`, `javax.annotation`).
- Check OpenRewrite Java upgrade recipes if automating mechanical edits.
- Create a migration branch and baseline tag.

## Risks

- JDK 11 removed `java.xml.bind` (JAXB), `java.activation`, `java.xml.ws`, and `java.corba`; explicit Jakarta dependencies are required.
- JDK 17 enforces strong encapsulation of internal JDK APIs; older reflection-heavy libraries fail with `InaccessibleObjectException` until upgraded or temporarily opened via `--add-opens`.
- Legacy GC flags (for example CMS removed in JDK 14) prevent JVM startup.
- Older Lombok, Mockito, and Gradle/Maven plugins fail to parse Java 17 bytecode.

## Migration Steps

1. Pin a clean branch and tag the Java 8 baseline.
   - Validation: `git status` is clean and baseline tests pass on JDK 8.
   - Exit criteria: Recoverable rollback point exists.
2. Upgrade Maven/Gradle wrapper and core plugins (compiler, surefire/failsafe, Lombok, Mockito, Jacoco) to JDK 17-compatible versions while still targeting Java 8.
   - Validation: `mvn test` or `./gradlew test` passes on JDK 8.
   - Exit criteria: Build toolchain supports JDK 17 before switching bytecode targets.
3. Add explicit dependencies for removed JDK 11 EE modules (`jakarta.xml.bind-api` / runtime, `jakarta.activation`, `javax.annotation-api`) where imported.
   - Validation: Compile succeeds with JDK 11 without missing `javax.xml.*` errors.
   - Exit criteria: App compiles and passes tests on JDK 11.
4. Switch CI, Docker, and compiler target to JDK 17; remove obsolete GC flags; replace `sun.*` internals (using `--add-opens` only temporarily and tracking each entry in `known-issues.md`).
   - Validation: `java -version` reports `17`; `mvn test` or `./gradlew test` exits `0`.
   - Exit criteria: Full suite and staging smoke checks pass on Java 17 LTS.

## Forward Note

Once stable on Java 17 LTS, continue to Java 21 LTS via
[`java-17-to-21`](java-17-to-21.md) (Temurin EOL `2031-09-30`; Java 25 LTS is
also available through `2033-09-30`).

## Validation

- Confirm `java -version` reports `17.x`.
- Run `mvn test` (or `./gradlew test`) and production build.
- Verify container startup flags contain no removed GC flags and minimal temporary `--add-opens`.

## Rollback

Revert the JDK 17 version and plugin-bump commits, restore the JDK 8 container
image, and keep the added characterization tests intact.

## Research

- [Oracle — JDK 17 Migration Guide](https://docs.oracle.com/en/java/javase/17/migrate/) - checked 2026-12-30 (official JDK 8/11→17 incompatibilities and strong encapsulation)
- [endoflife.date — Eclipse Temurin](https://endoflife.date/eclipse-temurin) - checked 2026-12-30 (JDK 17 LTS EOL `2029-01-31`, JDK 21 LTS EOL `2031-09-30`, JDK 25 LTS EOL `2033-09-30`)
- [OpenRewrite Documentation](https://docs.openrewrite.org/) - checked 2026-12-30 (automated Java upgrade recipes)
