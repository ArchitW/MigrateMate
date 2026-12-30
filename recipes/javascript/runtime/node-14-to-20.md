---
id: node-14-to-20
title: Upgrade Node.js 14 to Node.js 20
description: Safely upgrade a JavaScript or Node.js project from Node.js 14 to Node.js 20.
ecosystem: javascript
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: nodejs
  cycle: "20"
tags:
  - node
  - runtime
  - lts
source:
  name: node
  versionRange: 14.x
target:
  name: node
  versionRange: 20.x
applicability:
  files:
    - package.json
    - Dockerfile
    - .github/workflows/*
  indicators:
    - "node:14"
    - '"node": "14'
    - '"node": ">=14'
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

# Upgrade Node.js 14 to Node.js 20

> **EOL Warning:** Node.js 20 (the target of this hop recipe) reached end of life (EOL) on 2026-04-30 and no longer receives security updates. Node.js 22 reaches EOL on 2027-04-30. After completing this hop, continue immediately with [`node-20-to-24`](node-20-to-24.md) (Node.js 24 receives security support until 2028-04-30; Node.js 26 has been Active LTS since 2026-10-28).
> Sources (checked 2026-12-30): [Node.js Previous Releases](https://nodejs.org/en/about/previous-releases), [endoflife.date — Node.js](https://endoflife.date/nodejs).

## Summary

Node.js 14 is out of support. Node.js 20 is an LTS release with OpenSSL 3,
newer V8, a built-in test runner, and a stable `fetch` API. This recipe
moves a project from Node.js 14 to Node.js 20 with a safety baseline first.

## When to Use

- `package.json` sets `engines.node` to `14.x` or a range that includes 14.
- Docker images or CI workflows use Node.js 14.
- The project needs security updates and current LTS support.

## Pre-checks

- Run existing tests on Node.js 14 and record the baseline.
- Check critical dependencies for Node.js 20 support.
- List native modules and packages that need prebuilt binaries.
- Create a migration branch and a known issues register.
- Check TLS settings and callbacks for OpenSSL 3 behavior.

## Risks

- OpenSSL 3 can reject legacy TLS protocols and weak ciphers.
- V8 changes can alter stack traces, sorting, and edge-case behavior.
- Removed APIs from Node.js 16 and 18 can break runtime code.
- Native modules can fail to compile or load on Node.js 20.
- Test tooling and linters can have new minimum Node.js versions.

## Migration Steps

1. Create a migration branch and tag the current state for rollback.
2. Add characterization tests for critical flows.
3. Update local development to Node.js 20 with the version manager.
4. Update `engines.node` in `package.json` to `20.x`.
5. Update Docker base images to `node:20` or a compatible slim image.
6. Update CI workflows to test with Node.js 20.
7. Regenerate the lockfile and reinstall dependencies.
8. Fix native module builds and update related packages.
9. Replace APIs removed or deprecated since Node.js 14.
10. Review OpenSSL 3 TLS behavior and update TLS configuration.
11. Run tests, build, smoke checks, and update documentation.

## Validation

- Run `npm test` on Node.js 20 and compare results with the baseline.
- Run `npm run build` and confirm the application starts correctly.
- Run `npm ls` and check for invalid peer dependencies.
- Verify TLS connections and background jobs in a staging environment.
- Check Docker and CI logs for warnings.

## Rollback

Revert the commit that changes `package.json`, the lockfile, the Dockerfile,
and CI runtime files. Deploy the previous Node.js 14 image until the rollback
is complete.
