---
id: log4j-1-to-2
title: Migrate Apache Log4j 1.x to Log4j 2
description: Replace EOL Apache Log4j 1.x with Log4j 2 using the official bridge or native API and updated configuration.
ecosystem: java
category: security
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - java
  - log4j
  - logging
  - security
  - migration
source:
  name: log4j
  versionRange: "1.x"
target:
  name: log4j2
  versionRange: "2.x"
applicability:
  files:
    - pom.xml
    - build.gradle
    - build.gradle.kts
  indicators:
    - "log4j:log4j"
    - "org.apache.log4j."
    - "log4j.properties"
validation:
  commands:
    - mvn test
rollback:
  strategy: Revert Log4j 2 dependency and configuration commits back to the previous baseline tag if logging breaks.
relatedRecipes:
  - java-8-to-17
  - security-hardening-baseline
---

# Migrate Apache Log4j 1.x to Log4j 2

> **Security & EOL Notice:** Apache Log4j `1.x` reached end of life in 2015 and carries known unpatched vulnerabilities. Always target the latest patched **Log4j 2** release.

## Summary

Apache Log4j 2 replaces EOL Log4j 1.x with modern architecture, parameterized
logging, and active security maintenance. Use the official `log4j-1.2-api`
bridge for a fast initial drop-in while planning direct migration to the Log4j 2
API (`org.apache.logging.log4j`) or SLF4J.

## When to Use

- `pom.xml` or `build.gradle*` depends on `log4j:log4j` (`1.2.x`).
- Source imports `org.apache.log4j.*` or ships `log4j.properties` / `log4j.xml`.

## Pre-checks

- Audit direct and transitive `log4j:log4j` dependencies (`mvn dependency:tree`).
- Inventory custom appenders, layouts, filters, and programmatic `PropertyConfigurator` / `DOMConfigurator` calls.
- Check whether the app already uses SLF4J (allowing routing through `log4j-slf4j2-impl` instead).
- Create a migration branch and baseline tag.

## Risks

- Leaving `log4j:log4j` (`1.x`) on the classpath alongside `log4j-1.2-api` causes classloader conflicts and keeps vulnerable code present.
- Custom Log4j 1.x appenders/layouts/filters often require rewriting to Log4j 2 plugins.
- Log4j 1.x `log4j.properties` compatibility mode supports most common patterns but can silently ignore unsupported options.

## Migration Steps

1. Inventory all `log4j:log4j` usages, custom appenders, and `log4j.properties` / `log4j.xml` files.
   - Validation: `mvn dependency:tree` lists every direct and transitive `log4j:log4j` path.
   - Exit criteria: Complete usage inventory captured.
2. Exclude `log4j:log4j` (`1.x`), add latest patched `org.apache.logging.log4j:log4j-core` and `log4j-api` (plus `log4j-1.2-api` bridge for incremental migration).
   - Validation: `mvn dependency:tree` confirms zero `log4j:log4j` `1.x` JARs remain.
   - Exit criteria: Only Log4j 2 artifacts resolve on the classpath.
3. Convert `log4j.properties` / `log4j.xml` to `log4j2.xml` (or verify supported bridge compatibility settings) and verify log output format, rotation, and levels in staging.
   - Validation: Tests and startup smoke check emit expected structured logs without configuration errors.
   - Exit criteria: Log output, rotation, and error levels match operational expectations.
4. In a follow-up commit, replace direct `org.apache.log4j.*` imports with `org.apache.logging.log4j.*` (or SLF4J) and remove `log4j-1.2-api` when unused.
   - Validation: `mvn test` exits `0` and `rg "org\\.apache\\.log4j\\."` returns zero matches.
   - Exit criteria: Zero Log4j 1.x API usage remains.

## Validation

- Confirm `mvn dependency:tree` shows zero `log4j:log4j` `1.x` artifacts.
- Confirm tests and staging startup produce expected logs without Log4j status warnings.

## Rollback

Revert dependency and config commits only as a last resort while fixing
appender/config incompatibilities (do not leave EOL Log4j 1.x in production).

## Research

- [Apache Log4j 2 — Migrating from Log4j 1.x](https://logging.apache.org/log4j/2.x/migrate-from-log4j1.html) - checked 2026-12-30 (official Log4j 1.x→2 migration guide and `log4j-1.2-api` bridge)
