---
id: spring-boot-2-to-3
title: Upgrade Spring Boot 2.7 to Spring Boot 3.x
description: Upgrade Spring Boot 2.x to Spring Boot 3.x (Java 17+ baseline, Jakarta EE namespace, Spring Security 6), with EOL notice to continue to 4.1+.
ecosystem: java
category: framework
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - java
  - spring-boot
  - framework
  - upgrade
source:
  name: spring-boot
  versionRange: "2.x"
target:
  name: spring-boot
  versionRange: "3.x"
applicability:
  files:
    - pom.xml
    - build.gradle
    - build.gradle.kts
  indicators:
    - "spring-boot-starter"
    - "org.springframework.boot"
validation:
  commands:
    - mvn test
rollback:
  strategy: Revert Spring Boot 3, Jakarta, and Spring Security 6 configuration commits back to the Spring Boot 2.7 tag.
relatedRecipes:
  - java-8-to-17
  - javax-to-jakarta
---

# Upgrade Spring Boot 2.7 to Spring Boot 3.x

> **EOL Warning:** Spring Boot `3.5` reached EOL on **`2026-06-30`**, and Spring Boot `4.0` reaches EOL on **`2026-12-31`**. Do **not** stop permanently at Spring Boot 3 — use this hop to clear Java 17 and Jakarta EE changes, then continue to Spring Boot `4.1` (EOL `2027-07-31`) or `4.2` (EOL `2027-12-31`).
> Source (checked 2026-12-30): [endoflife.date — Spring Boot](https://endoflife.date/spring-boot).

## Summary

Spring Boot 3.0 requires **Java 17+**, **Jakarta EE 9/10** (`jakarta.*`), and
**Spring Security 6** (`SecurityFilterChain` beans replacing
`WebSecurityConfigurerAdapter`). Upgrade to the latest **Spring Boot 2.7.x**
first, enable the properties migrator, migrate `javax.*` → `jakarta.*`, then
move through 3.x toward a supported 4.x release.

## When to Use

- `pom.xml` or `build.gradle*` uses `org.springframework.boot` `2.x`.
- App has already moved to Java `17`+ (run [`java-8-to-17`](../runtime/java-8-to-17.md) first).

## Pre-checks

- Upgrade to latest `2.7.x` with passing tests before starting the 3.0 jump.
- Confirm Java runtime is `17` or newer (`java -version`).
- Audit Spring Cloud, Hibernate/JPA, Actuator, Micrometer, and third-party starters for Boot 3 compatibility.
- Add `spring-boot-properties-migrator` temporarily to surface renamed/removed `application.properties` / `application.yml` keys.
- Create a migration branch and baseline tag.

## Risks

- `WebSecurityConfigurerAdapter` is removed in Spring Security 6; misconfigured `SecurityFilterChain` beans can lock down or accidentally expose routes.
- Trailing slash matching (`useTrailingSlashMatch`) defaults to `false` in Spring Framework 6 / Boot 3.
- `javax.*` → `jakarta.*` changes affect Servlet, JPA, Validation, and JAXB classes (see [`javax-to-jakarta`](../library/javax-to-jakarta.md)).
- `META-INF/spring.factories` auto-configuration entries moved to `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`.
- Hibernate 6 changes query/ID-generation defaults and dialect auto-detection.

## Migration Steps

1. Upgrade to the latest Spring Boot `2.7.x` and verify tests pass on Java 17.
   - Validation: `mvn test` or `./gradlew test` passes on `2.7.x` + JDK 17.
   - Exit criteria: Clean `2.7.x` baseline recorded.
2. Replace `WebSecurityConfigurerAdapter` with `SecurityFilterChain` beans and move deprecated config properties using `spring-boot-properties-migrator`.
   - Validation: Security integration tests verify auth/authz rules for both allowed and denied routes.
   - Exit criteria: Security config uses modern Spring Security APIs before the Boot 3 bump.
3. Bump to Spring Boot `3.x`, apply [`javax-to-jakarta`](../library/javax-to-jakarta.md) (consider OpenRewrite), and update `AutoConfiguration.imports` files.
   - Validation: Compile succeeds and zero moved `javax.*` imports remain.
   - Exit criteria: Application boots and passes tests on Spring Boot `3.x`.
4. Test trailing-slash routes, Actuator endpoints, Hibernate queries, and remove temporary `spring-boot-properties-migrator`.
   - Validation: Full test suite and staging smoke tests pass.
   - Exit criteria: Track follow-up ticket to continue to Spring Boot `4.1` / `4.2`.

## Validation

- Run `mvn test` (or `./gradlew test`) and boot the packaged app in staging.
- Verify auth rules on protected and public endpoints.
- Confirm `spring-boot-properties-migrator` is removed before production deploy.

## Rollback

Revert the Spring Boot 3, Jakarta, and Spring Security 6 commits together to
restore the Spring Boot `2.7.x` tag.

## Research

- [Spring Boot 3.0 Migration Guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-3.0-Migration-Guide) - checked 2026-12-30 (official Spring Boot 2.7→3.0 breaking changes)
- [endoflife.date — Spring Boot](https://endoflife.date/spring-boot) - checked 2026-12-30 (`3.5` EOL `2026-06-30`, `4.0` EOL `2026-12-31`, `4.1` EOL `2027-07-31`, `4.2` EOL `2027-12-31`)
- [OpenRewrite Documentation](https://docs.openrewrite.org/) - checked 2026-12-30 (automated Spring Boot 2→3 recipes)
