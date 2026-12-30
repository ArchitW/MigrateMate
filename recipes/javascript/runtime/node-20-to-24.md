---
id: node-20-to-24
title: Upgrade Node.js 20 to Node.js 24
description: Safely upgrade a JavaScript or Node.js project from EOL Node.js 20 to Node.js 24 LTS.
ecosystem: javascript
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: nodejs
  cycle: "24"
tags:
  - node
  - runtime
  - lts
source:
  name: node
  versionRange: 20.x
target:
  name: node
  versionRange: 24.x
applicability:
  files:
    - package.json
    - Dockerfile
    - .github/workflows/*
  indicators:
    - "node:20"
    - '"node": "20'
    - '"node": ">=20'
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert Node version files, lockfile, Docker image, and CI runtime changes.
relatedRecipes:
  - add-characterization-tests
  - migration-readiness-checklist
  - node-14-to-20
---

# Upgrade Node.js 20 to Node.js 24

## Summary

Node.js 20 reached end of life (EOL) on 2026-04-30 and no longer receives
security updates. Node.js 22 reaches EOL on 2027-04-30. Node.js 24 receives
security support until 2028-04-30 (Node.js 26 has been Active LTS since
2026-10-28). This recipe moves a project from Node.js 20 to Node.js 24 in
small, reversible steps.

## When to Use

- `package.json` sets `engines.node` to `20.x` or a range that includes 20.
- Docker images or CI workflows use Node.js 20.
- The project is finishing a hop through `node-14-to-20` and must reach a supported runtime.

## Pre-checks

- Confirm tests run on Node.js 20 and record the baseline result.
- Audit TLS certificates and key sizes for RSA, DSA, DH keys shorter than 2048 bits, ECC keys shorter than 224 bits, and RC4 ciphers.
- Check host and CI platforms against dropped binary targets (32-bit Windows `x86`, 32-bit Linux `armv7`, and macOS older than 13.5).
- List native C/C++ addons that must be rebuilt for V8 13.6 (and check Windows build tooling for `ClangCL` instead of MSVC).
- Search application code and bundled dependencies for `url.parse()`, legacy import assertions, and implicit `corepack enable` usage.
- Create a migration branch and a known issues register.

## Risks

- OpenSSL 3.5 in Node.js 24 defaults to security level 2, blocking RSA, DSA, and DH keys shorter than 2048 bits, ECC keys shorter than 224 bits, and RC4 cipher suites.
- V8 13.6 updates break uncompiled native C/C++ addons and add new globals/syntax features (`Float16Array`, `RegExp.escape`, `Error.isError`, explicit resource management `using`). Windows builds require `ClangCL` instead of MSVC.
- `DEP0169` makes `url.parse()` a runtime deprecation for application code outside `node_modules` (including bundled third-party code). The Node.js security team does not issue CVEs for `url.parse()` issues.
- Pre-built binaries are no longer shipped for 32-bit Windows (`x86`) or 32-bit Linux (`armv7`), and macOS binaries require macOS 13.5 or newer.
- Stricter standards compliance applies to `fetch()` and `AbortSignal` validation, and JSON imports use `import ... with { type: 'json' }` instead of legacy import assertions.
- `AsyncLocalStorage` defaults to `AsyncContextFrame`, and `URLPattern` is exposed globally.
- Bundled `npm` upgrades to npm 11, which can change lockfile or install behavior.
- Corepack behavior shifts across Node.js 22 and 24; CI/Docker environments relying on implicit `corepack enable` may fail without explicit package manager installation.

## Research

- [Node.js Previous Releases](https://nodejs.org/en/about/previous-releases) - checked 2026-12-30 (Node 20 EOL 2026-04-30; Node 22 EOL 2027-04-30; Node 24 security support to 2028-04-30; Node 26 Active LTS since 2026-10-28)
- [endoflife.date — Node.js](https://endoflife.date/nodejs) - checked 2026-12-30 (EOL and LTS support schedule confirmation)

## Migration Steps

1. Create a migration branch and tag the current Node.js 20 state for rollback.
   - Exit criteria: Clean branch created and rollback tag pushed or recorded locally.
2. Add or confirm characterization tests on Node.js 20 and record baseline pass/fail results.
   - Exit criteria: Baseline test and build outputs captured before runtime edits.
3. Verify deployment, developer, and CI operating systems support Node.js 24 binaries (64-bit Linux/Windows, macOS 13.5+).
   - Exit criteria: All target environments verified compatible with Node.js 24.
4. Update local development to Node.js 24 with the project version manager (`.nvmrc` or `.node-version`).
   - Exit criteria: `node -v` reports `v24.x.x` locally.
5. Update `engines.node` in `package.json` to `24.x` (or `>=24.0.0 <25` if you pin a major line).
   - Exit criteria: `package.json` declares Node.js 24 with no conflicting nested engine pins.
6. Update Docker base images to `node:24` (or a compatible slim/alpine variant) and explicitly install `pnpm`/`yarn` if not relying on Corepack.
   - Exit criteria: Container image builds cleanly on Node.js 24.
7. Update CI workflows to install and test with Node.js 24.
   - Exit criteria: CI config specifies Node.js 24 and matches local package manager setup.
8. Regenerate the lockfile and reinstall dependencies under Node.js 24 (npm 11 if using npm), rebuilding native C/C++ addons.
   - Exit criteria: Clean install completes with zero native addon build errors.
9. Replace `url.parse()` calls flagged by `DEP0169` with WHATWG `new URL()` (or update bundled dependencies that trigger it), and convert legacy import assertions to `with { type: 'json' }`.
   - Exit criteria: Test and startup logs contain no `DEP0169` warnings from application code.
10. Verify TLS/crypto connections and certificates comply with OpenSSL 3.5 security level 2 (2048-bit+ RSA/DSA/DH, 224-bit+ ECC, no RC4) and verify `fetch()` / `AbortSignal` / `AsyncLocalStorage` paths.
    - Exit criteria: Integration and staging smoke checks pass TLS and async-context paths without error.
11. Run the full test suite, production build, and smoke checks on Node.js 24, then update project documentation.
    - Exit criteria: All tests, build checks, and staging smoke checks pass with documentation updated.

## Validation

- Run `node -v` and confirm Node.js 24 is active.
- Run `npm test` on Node.js 24 and compare results with the Node.js 20 baseline.
- Run `npm run build` and confirm the application starts and serves traffic.
- Run `npm ls` and confirm no invalid peer dependencies.
- Inspect test, Docker, and CI logs for `DEP0169` or OpenSSL 3.5 errors.
- Verify TLS connections, native addons, and background jobs in a staging environment.

## Rollback

Revert the commit that changes `package.json`, the lockfile, `.nvmrc`/`.node-version`,
the Dockerfile, and CI runtime files. Redeploy the previous Node.js 20 image
or tag if rollback is needed before issues are fixed.
