---
id: node-12-to-18
title: Upgrade Node.js 12 to Node.js 18
description: Safely upgrade a JavaScript or Node.js project from Node.js 12 to Node.js 18.
ecosystem: javascript
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: nodejs
  cycle: "18"
tags:
  - node
  - runtime
  - lts
source:
  name: node
  versionRange: 12.x
target:
  name: node
  versionRange: 18.x
applicability:
  files:
    - package.json
    - Dockerfile
    - .github/workflows/*
  indicators:
    - "node:12"
    - '"node": "12'
    - '"node": ">=12'
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert Node version files, lockfile, Docker image, and CI runtime changes.
relatedRecipes:
  - add-characterization-tests
  - migration-readiness-checklist
---

# Upgrade Node.js 12 to Node.js 18

> **EOL Warning:** Node.js 18 (the target of this hop recipe) is end of life (EOL) and no longer receives security updates. Node.js 20 reached EOL on 2026-04-30, and Node.js 22 reaches EOL on 2027-04-30. After completing this hop, continue upgrading with [`node-20-to-24`](node-20-to-24.md) (Node.js 24 receives security support until 2028-04-30; Node.js 26 has been Active LTS since 2026-10-28).
> Sources (checked 2026-12-30): [Node.js Previous Releases](https://nodejs.org/en/about/previous-releases), [endoflife.date — Node.js](https://endoflife.date/nodejs).

## Summary

Node.js 12 is out of support. Node.js 18 is an LTS release with newer V8,
OpenSSL 3, and built-in `fetch`. This recipe moves a project from Node.js 12
to Node.js 18 in small, reversible steps.

## When to Use

- `package.json` sets `engines.node` to `12.x` or a range that includes 12.
- Docker images or CI workflows use Node.js 12.
- The project must stay on an LTS release with security updates.

## Pre-checks

- Confirm tests run on Node.js 12 and record the baseline result.
- List native dependencies that need prebuilt binaries.
- Check that critical dependencies support Node.js 18.
- Create a migration branch and a known issues register.

## Risks

- OpenSSL 3 can reject legacy TLS settings and older cipher suites.
- V8 changes can change error messages and edge-case behavior.
- Old native modules can fail to build or load on Node.js 18.
- Legacy `url.parse` and `querystring` behavior has small differences.

## Migration Steps

1. Create a migration branch and tag the current state for rollback.
2. Update local development to Node.js 18 with the project version manager.
3. Update `engines.node` in `package.json` to `18.x`.
4. Update the Docker base image to `node:18` or a compatible slim image.
5. Update CI workflows to install and test with Node.js 18.
6. Regenerate the lockfile with the package manager.
7. Reinstall dependencies and fix native module build errors.
8. Update test tooling and TypeScript settings that depend on Node.js 12.
9. Replace APIs removed or deprecated in Node.js 14, 16, and 18.
10. Run the full test suite, build, and smoke checks on Node.js 18.
11. Remove temporary compatibility flags and update project documentation.

## Validation

- Run `npm test` on Node.js 18 and compare results with the baseline.
- Run `npm run build` and confirm the output starts and serves traffic.
- Run `npm ls` and confirm no invalid peer dependencies.
- Check Docker and CI logs for deprecation warnings.

## Rollback

Revert the commit that changes `package.json`, the lockfile, the Dockerfile,
and CI runtime files. Deploy the previous Node.js 12 image if a release is
needed before the rollback completes.
