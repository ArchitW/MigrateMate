---
id: request-to-undici
title: Migrate request to undici
description: Replace the deprecated request HTTP client with undici (noting native fetch, got, and axios alternatives).
ecosystem: javascript
category: library
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - request
  - undici
  - http
  - deprecated
source:
  name: request
  versionRange: "*"
target:
  name: undici
  versionRange: "*"
applicability:
  files:
    - package.json
  packageDependencies:
    - request
  indicators:
    - "require('request')"
    - 'require("request")'
    - "from 'request'"
    - 'from "request"'
validation:
  commands:
    - npm test
rollback:
  strategy: Restore request in package.json, regenerate the lockfile, and revert the HTTP wrapper and call-site commits.
relatedRecipes:
  - replace-request-with-fetch
  - add-characterization-tests
  - node-20-to-24
---

# Migrate `request` to `undici`

## Summary

The `request` package was deprecated in February 2020 and no longer receives
fixes. For Node.js services needing explicit connection pooling, custom
dispatchers, or low-level HTTP control, migrate to `undici` (the HTTP/1.1
client and Fetch implementation that also powers Node.js native `fetch`). For
simpler call sites on Node.js 18+, native global `fetch` requires no extra
dependency (`replace-request-with-fetch`); `got` and `axios` are also viable
alternatives when high-level ergonomics or interceptors are needed.

## When to Use

- `package.json` includes `request` (or `request-promise` / `request-promise-native`).
- Source code runs on Node.js and needs `undici` features such as `Agent`, `setGlobalDispatcher`, mocking, or streaming `request()`.
- If you only need basic JSON/text HTTP requests on Node.js 18+, use `replace-request-with-fetch` instead.

## Pre-checks

- Inventory every import of `request` across source, scripts, and tests.
- Record options in use: timeouts, redirects, cookies, proxies, form/multipart uploads, streams, retries, and custom TLS agents.
- Confirm your Node.js version and check whether native `fetch`, `got`, or `axios` would be a simpler fit than direct `undici`.
- Add characterization tests (or recorded fixtures) for each HTTP call site.
- Create a migration branch and baseline tag.

## Risks

- `undici` does not follow redirects automatically unless configured, and does not share `request`'s callback API.
- `undici` does not reject on non-2xx HTTP status codes; callers must inspect `statusCode` (for `undici.request`) or `response.ok` (for `undici.fetch`).
- Cookie jars, automatic retries, and `qs` query serialization are not built into `undici` directly.
- Unconsumed response bodies leak sockets if a stream/body is ignored without draining or cancelling.

## Migration Steps

1. Create a migration branch and tag the current `request`-based baseline.
   - Validation: `git status` shows a clean branch and tag exists.
   - Exit criteria: Rollback point is recorded before dependency edits.
2. Confirm characterization tests cover happy paths, non-2xx responses, timeouts, and error handling for each HTTP call site.
   - Validation: `npm test` passes against current `request` usage.
   - Exit criteria: Expected request/response behavior is pinned by tests.
3. Confirm the target client: install `undici` if using `undici` APIs directly, or switch to `replace-request-with-fetch` (native Node.js 18+ `fetch`), `got`, or `axios` if those better match your requirements.
   - Validation: `npm ls undici` (if chosen) confirms installation without peer conflicts.
   - Exit criteria: Target HTTP client decision is documented in the PR or `decisions.md`.
4. Introduce a thin project-local HTTP helper wrapping `undici` (`request` or `fetch`) for shared headers, timeouts, and error normalization.
   - Validation: Unit tests for the helper pass.
   - Exit criteria: Call sites can migrate incrementally behind one seam.
5. Migrate call sites one module at a time, converting callbacks to `async`/`await`, checking `statusCode`/`response.ok`, and explicitly consuming or draining response bodies.
   - Validation: `npm test` passes after each migrated module.
   - Exit criteria: No remaining modules call `request(...)` directly.
6. Update test mocks from `request` stubs to `undici` `MockAgent` (or helper-level mocks).
   - Validation: `npm test` passes with zero live network calls.
   - Exit criteria: Tests validate error paths and non-2xx handling cleanly.
7. Remove `request` from `package.json`, regenerate the lockfile, and search for leftover imports.
   - Validation: `npm ls request` returns empty and import search returns zero matches.
   - Exit criteria: `request` is fully removed from dependencies and source files.

## Validation

- Run `npm test` and confirm all unit and integration tests pass.
- Run `npm ls request` and confirm no direct dependency remains.
- Search for remaining imports: `rg "require\\(['\"]request['\"]\\)|from ['\"]request['\"]"`.
- Smoke-test outbound HTTP requests covering timeouts, non-2xx errors, and streaming/upload paths.

## Rollback

Revert the commits removing `request` and rewriting call sites. Restore
`request` in `package.json` and the lockfile, keeping the new characterization
tests separate so they can still verify the restored behavior.

## Research

- [request Deprecation Issue (#3142)](https://github.com/request/request/issues/3142) - checked 2026-12-30 (official deprecation record for `request`)
- [request Repository](https://github.com/request/request) - checked 2026-12-30 (archived/deprecated status confirmation)
- [Undici Documentation](https://undici.nodejs.org/) - checked 2026-12-30 (official `undici` HTTP client documentation)
- [Undici Repository](https://github.com/nodejs/undici) - checked 2026-12-30 (Node.js official `undici` implementation)
- [Node.js Globals — `fetch`](https://nodejs.org/api/globals.html#fetch) - checked 2026-12-30 (native `fetch` backed by `undici` on Node.js 18+)
- [got Repository](https://github.com/sindresorhus/got) - checked 2026-12-30 (alternative Node.js HTTP client)
- [axios Documentation](https://axios-http.com/) - checked 2026-12-30 (alternative promise-based HTTP client)
