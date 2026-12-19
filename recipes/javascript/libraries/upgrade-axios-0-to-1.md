---
id: upgrade-axios-0-to-1
title: Upgrade axios 0.x to 1.x
description: Upgrade a JavaScript or TypeScript project from axios 0.x to axios 1.x.
ecosystem: javascript
category: library
risk: medium
status: stable
requiresTests: true
tags:
  - axios
  - http
  - upgrade
source:
  name: axios
  versionRange: 0.x
target:
  name: axios
  versionRange: 1.x
applicability:
  files:
    - package.json
  packageDependencies:
    - axios
  indicators:
    - axios
validation:
  commands:
    - npm test
rollback:
  strategy: Revert axios dependency and request handling changes.
relatedRecipes:
  - add-characterization-tests
---

# Upgrade axios 0.x to 1.x

## Summary

axios 1.x includes improved TypeScript types, new defaults, and changes to
error handling and response types. Upgrade in a dedicated step and verify
each HTTP call site against the new behavior.

## When to Use

- `package.json` uses `axios` 0.x.
- The project needs current TypeScript types or security updates.
- Code depends on axios defaults, interceptors, or error handling.

## Pre-checks

- Record the current axios version and lockfile entry.
- Find all axios imports and wrapper modules.
- List interceptors, default headers, timeout settings, and error handlers.
- Add characterization tests for each HTTP call site.
- Create a migration branch and a known issues register.

## Breaking Changes and Risks

- TypeScript types are stricter; response and error types can need annotations.
- Default behavior changed for some headers, redirects, and status handling.
- Error handling paths and `AxiosError` types can differ.
- Interceptor and transformer signatures can require updates.
- Browser and Node.js bundle configuration can change with the new package layout.

## Migration Steps

1. Create a migration branch and tag the current state for rollback.
2. Update `axios` to `^1` in `package.json` and regenerate the lockfile.
3. Fix TypeScript errors in response and error handling code.
4. Review `axios.defaults` usage and move shared settings to one instance.
5. Update interceptors for the new request and response types.
6. Review error handlers for `AxiosError` properties and status checks.
7. Replace deprecated adapter or cancel token usage with supported APIs.
8. Update mocks and tests for the new response shape.
9. Run the full test suite and HTTP smoke checks.

## Validation

- Run `npm test` and confirm all tests pass.
- Check TypeScript compilation with no axios type errors.
- Run smoke tests for success responses, timeouts, and error responses.
- Compare request headers and retry behavior with the baseline.

## Rollback

Revert the commit that changes `package.json`, the lockfile, and source files
that handle axios responses or errors. Reinstall dependencies and run tests on
axios 0.x to confirm the previous behavior is restored.
