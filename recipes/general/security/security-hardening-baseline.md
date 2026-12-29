---
id: security-hardening-baseline
title: Application Security Hardening Baseline
description: Eliminate injection vulnerabilities, authentication bypasses, plaintext credentials, XSS outputs, and secret leaks.
ecosystem: general
category: security
risk: high
status: stable
requiresTests: true
tags:
  - security
  - injection
  - authentication
  - secrets
applicability:
  indicators:
    - ecosystems
validation:
  commands:
    - git diff
rollback:
  strategy: Restore compatibility guards via configuration if a strict rule blocks a legacy integration while fixing the caller.
relatedRecipes:
  - senior-code-review
  - observability-and-error-handling
---

# Application Security Hardening Baseline

## Summary

Audit and remediate critical OWASP-class risks systematically across request handling, persistence, authentication, output rendering, and secrets management.

## When to Use

- Legacy applications exposed to user input, authentication, payments, or file uploads.
- Before upgrading frameworks or shipping new features on existing codebases.

## Steps

1. Parameterize every SQL, LDAP, or shell query; forbid string concatenation with user or session data.
2. Enforce authentication and authorization checks at entry boundaries and terminate execution immediately on failure.
3. Replace plaintext passwords and weak hashes with modern memory-hard password hashing (`password_hash`, `argon2`, `bcrypt`).
4. Escape all dynamic output according to render context (HTML, attribute, URL, JSON).
5. Remove hardcoded credentials, rotate exposed secrets, and block debug logs or backup scripts from public webroots.

## Validation

Verify static checks, security regression tests, and secret scans pass after remediation.

## Rollback

Keep isolated security patches per concern so individual rules can be tuned without disabling the whole baseline.
