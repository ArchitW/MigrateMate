---
id: javax-to-jakarta
title: Migrate javax.* to jakarta.* Namespace
description: Transition Java EE javax.* APIs and dependencies to Jakarta EE jakarta.* packages cleanly ahead of Spring Boot 3 and modern servlet containers.
ecosystem: java
category: library
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - java
  - jakarta
  - javax
  - migration
source:
  name: javax
  versionRange: "ee8"
target:
  name: jakarta
  versionRange: "ee9-ee10"
applicability:
  files:
    - pom.xml
    - build.gradle
    - build.gradle.kts
  indicators:
    - "import javax.servlet."
    - "import javax.persistence."
    - "import javax.validation."
validation:
  commands:
    - mvn test
rollback:
  strategy: Revert the namespace rewrite and Jakarta dependency bumps together to restore the javax.* baseline.
relatedRecipes:
  - spring-boot-2-to-3
  - java-8-to-17
---

# Migrate `javax.*` to `jakarta.*` Namespace

## Summary

Jakarta EE 9+ renamed Java EE packages from `javax.*` to `jakarta.*`
(`javax.servlet`, `javax.persistence`, `javax.validation`, `javax.annotation`,
`javax.xml.bind`, `javax.mail`, `javax.inject`, `javax.transaction`).
**Do not blindly search-and-replace every `javax.*` import** — JDK standard
packages like `javax.sql.*`, `javax.crypto.*`, `javax.net.*`, and
`javax.swing.*` remain `javax.*`.

## When to Use

- Preparing to upgrade to Spring Boot 3+, Tomcat 10+, Jetty 12, Hibernate 6, or Quarkus 3.
- Source files or dependencies import moved Java EE `javax.*` packages.

## Pre-checks

- Confirm every third-party library on the classpath has a Jakarta EE 9/10-compatible release (mixing `javax.*` and `jakarta.*` binaries causes runtime `NoClassDefFoundError` / `ClassCastException`).
- Inventory exact `javax.*` imports, separating moved EE packages from JDK-owned `javax.*` packages.
- Consider OpenRewrite for accurate AST-based package and coordinate rewrites.
- Create a migration branch and baseline tag.

## Risks

- Global `s/javax/jakarta/g` corrupts JDK packages (`javax.sql`, `javax.crypto`, `javax.net.ssl`, `javax.naming`, `javax.swing`).
- Transitive `javax.*` artifacts left on the classpath cause silent runtime failures when containers expect `jakarta.*`.
- XML descriptors (`persistence.xml`, `web.xml`, `beans.xml`) and `META-INF/services/` files also reference package names and must be updated.

## Migration Steps

1. Pin a clean branch and verify baseline tests pass.
   - Validation: `mvn test` or `./gradlew test` passes.
   - Exit criteria: Baseline recorded.
2. Audit dependencies for Jakarta-compatible versions (`mvn dependency:tree` or `./gradlew dependencies`).
   - Validation: Every framework/library using moved `javax.*` packages has a verified Jakarta release.
   - Exit criteria: No blocking `javax.*`-only transitive dependency remains.
3. Update Maven/Gradle coordinates to `jakarta.*` versions and apply targeted package rewrites (for example via OpenRewrite) to only the moved EE packages.
   - Validation: Compile succeeds with zero `package javax.* does not exist` errors.
   - Exit criteria: Zero JDK-owned `javax.*` imports were altered.
4. Update `META-INF/services/*`, `web.xml`, `persistence.xml`, reflection strings, and configuration files referencing moved `javax.*` class names.
   - Validation: Full test suite and container boot smoke test pass.
   - Exit criteria: Zero runtime `NoClassDefFoundError` / `ClassNotFoundException` for `javax.*` EE classes.

## Validation

- Run `mvn test` (or `./gradlew test`) and boot the app in the target container.
- Search for leftover moved imports: `rg "import javax\\.(servlet|persistence|validation|xml\\.bind|mail|transaction|inject)\\."`.
- Confirm `mvn dependency:tree` shows no conflicting `javax.*` servlet/persistence artifacts.

## Rollback

Revert both the package-rewrite commit and the dependency-bump commit together;
`javax.*` and `jakarta.*` versions cannot be reverted independently.

## Research

- [Jakarta EE Specifications](https://jakarta.ee/specifications/) - checked 2026-12-30 (official Jakarta EE namespace specifications)
- [OpenRewrite Documentation](https://docs.openrewrite.org/) - checked 2026-12-30 (AST-based `javax`→`jakarta` migration recipes)
- [Spring Boot 3.0 Migration Guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.0-Migration-Guide) - checked 2026-12-30 (Jakarta EE 9/10 transition context)
