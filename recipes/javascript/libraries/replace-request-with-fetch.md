---
id: replace-request-with-fetch
title: Replace deprecated request package with fetch or undici
description: Migrate away from the deprecated request package.
ecosystem: javascript
category: library
risk: medium
status: stable
requiresTests: true
tags:
  - request
  - fetch
  - dependency
  - deprecated
source:
  name: request
  versionRange: "*"
target:
  name: fetch
  versionRange: native-or-undici
applicability:
  files:
    - package.json
  packageDependencies:
    - request
  indicators:
    - "require('request')"
    - 'require("request")'
validation:
  commands:
    - npm test
rollback:
  strategy: Revert dependency and source changes for the request replacement.
relatedRecipes:
  - node-12-to-18
  - add-characterization-tests
---

# Replace Deprecated `request` with `fetch` or `undici`

## Summary

The `request` package is deprecated and no longer receives fixes. Replace it
with the built-in `fetch` API on Node.js 18 or newer, or with `undici` on
Node.js 16, or with `axios` when the project needs its feature set.

## When to Use

- `request` is listed in `dependencies` or `devDependencies`.
- Code imports `request` or calls `require('request')`.
- The project runs on Node.js 18 or newer and can use native `fetch`.

## Pre-checks

- Find all usages of `request` in source, scripts, and tests.
- List features in use: streams, cookies, proxies, uploads, or retries.
- Check the target Node.js version before choosing `fetch` or `undici`.
- Add characterization tests for each HTTP call site.
- Create a migration branch and a known issues register.

## Migration Steps

1. Choose the replacement: native `fetch` on Node.js 18 or newer, `undici` on
   Node.js 16, or `axios` for advanced features.
2. Create a small wrapper module for HTTP requests when many call sites exist.
3. Replace one call site with the new client and handle the result type.
4. Convert callback and stream usage to promises or async functions.
5. Update error handling for non-2xx responses and network errors.
6. Update tests and mocks for the new client.
7. Remove `request` from `package.json` and regenerate the lockfile.
8. Run tests and search the codebase for remaining `request` imports.

## Validation

- Run `npm test` and confirm all tests pass.
- Search for remaining imports: `rg "require\\(['\"]request['\"]\\)|from ['\"]request['\"]"`.
- Run smoke tests for API calls that use authentication, retries, and uploads.
- Confirm `npm ls request` shows no remaining dependency.

## Rollback

Revert the commit that changes dependency files and source call sites. Restore
`request` in `package.json`, regenerate the lockfile, and run tests to confirm
the previous behavior is back.
