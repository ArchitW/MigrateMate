---
id: express-4-to-5
title: Upgrade Express 4 to Express 5
description: Safely upgrade a Node.js application from Express 4 to Express 5, handling path-to-regexp v8 route changes and async error propagation.
ecosystem: javascript
category: framework
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - express
  - framework
  - upgrade
  - path-to-regexp
source:
  name: express
  versionRange: 4.x
target:
  name: express
  versionRange: 5.x
applicability:
  files:
    - package.json
  packageDependencies:
    - express
  indicators:
    - "express"
    - "express-async-errors"
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert express version, lockfile, route patterns, and middleware changes to the Express 4 baseline tag.
relatedRecipes:
  - add-characterization-tests
  - node-20-to-24
---

# Upgrade Express 4 to Express 5

## Summary

Express 5 requires Node.js 18 or newer and upgrades `path-to-regexp` from v0.x
to v8.x. Bare `*` wildcards and inline regular expressions in route strings now
throw `PathError` at startup. Express 4 entered maintenance on 2025-04-01
through 2027-12-31, with official end of life on 2028-01-01 (earlier announced
as no sooner than October 2026). This recipe upgrades Express 4 to Express 5 in
small, reversible steps.

## When to Use

- `package.json` depends on `express` `4.x`.
- The runtime is Node.js 18 or newer (prefer Node.js 24 LTS; see `node-20-to-24`).
- The codebase registers Express routes, middleware, or `express-async-errors`.

## Pre-checks

- Confirm tests pass on Express 4 and capture baseline route responses.
- Confirm Node.js is 18 or newer in local, CI, and production environments.
- Search all route definitions for bare `*`, optional `?` suffixes, and inline regex groups (for example `/:id([0-9]+)`).
- Search for `req.query` mutations, `req.body` reads before body parsers, `res.redirect('back')`, and `app.del()`.
- Check whether `express-async-errors` is installed.
- Create a migration branch and tag the current Express 4 state.

## Risks

- **`path-to-regexp` v8 startup crashes (highest risk):** bare `*` wildcards, inline regexes inside route strings, and `?` optional parameter syntax throw `PathError` when the server boots.
- `req.query` is now a read-only getter; middleware that mutates or reassigns `req.query` directly will throw.
- `req.body` evaluates to `undefined` instead of `{}` when no body-parser middleware ran.
- `express-async-errors` is unnecessary because Express 5 natively forwards rejected promises to error-handling middleware; leaving it installed can conflict at startup.
- Default query parser and `express.urlencoded()` defaults are stricter (`extended: false` unless set explicitly).
- Legacy response/app method signatures (such as `app.del()` or `res.json(obj, status)`) are removed.

## Migration Steps

1. Create a migration branch and record a rollback tag for the Express 4 baseline.
   - Validation: `git status` and `git tag --list` show the clean branch and tag.
   - Exit criteria: Express 4 baseline is recoverable in one revert or checkout.
2. Confirm characterization tests cover key HTTP routes, error handlers, query parsing, and wildcard fallback routes.
   - Validation: `npm test` passes on Express 4.
   - Exit criteria: Baseline route and error-handling behavior is captured.
3. Upgrade `express` to `5.x` in `package.json` and regenerate the lockfile on Node.js 18+.
   - Validation: `npm ls express` reports `5.x` with no peer conflicts.
   - Exit criteria: Clean install completes on a supported Node.js runtime.
4. Run the official Express codemod CLI against the repository and review the full diff manually (see `@expressjs/codemod` for available recipes).
   - Validation: Inspect `git diff` after running `npx codemod @expressjs/<codemod>` from the Express Codemod Registry.
   - Exit criteria: Deprecated method signatures and legacy helpers are updated and manually reviewed.
5. Update route strings for `path-to-regexp` v8 first (highest-risk change): replace bare `*` with named wildcards (such as `/*splat`), replace optional `?` suffixes with brace grouping (such as `/old-page{.html}` or `/:file{.:ext}`), and move inline regex constraints into handlers or `RegExp` routes.
   - Validation: Start the app and exercise route registration tests.
   - Exit criteria: Application boots with zero `PathError` exceptions.
6. Remove `express-async-errors` if installed, and verify async route rejections reach the Express error-handling middleware.
   - Validation: `npm ls express-async-errors` returns empty and async-error tests pass.
   - Exit criteria: Rejected async handlers return expected error responses.
7. Audit `req.query` reads/writes, `req.body` undefined checks, and explicit `express.urlencoded({ extended: ... })` / query parser settings.
   - Validation: `npm test` passes query and body parsing assertions.
   - Exit criteria: No middleware mutates `req.query` or assumes `req.body` is `{}` without parsing.
8. Run the full test suite, build, and staging smoke tests across representative routes.
   - Validation: `npm test && npm run build` exits `0`.
   - Exit criteria: All route, error, and smoke checks match the Express 4 baseline.

## Validation

- Run `npm test` and confirm all route and middleware tests pass.
- Run `npm run build` and boot the server to confirm zero `PathError` startup errors.
- Verify wildcard 404/fallback routes, query-string parsing, URL-encoded bodies, and rejected async handlers.
- Confirm `npm ls express` shows `5.x` and `express-async-errors` is removed.

## Rollback

Revert the migration commit(s) touching `package.json`, the lockfile, route
patterns, and middleware. Reinstall dependencies for Express 4 and redeploy the
tagged Express 4 build. Keep newly added characterization tests on a separate
commit if you want to retain them across a rollback.

## Research

- [Express 5 Migration Guide](https://expressjs.com/en/guide/migrating-5.html) - checked 2026-12-30 (official Express 5 breaking changes and migration checklist)
- [Express.js Repository](https://github.com/expressjs/express) - checked 2026-12-30 (Express 4 maintenance timeline and Express 5 status)
- [path-to-regexp Repository](https://github.com/pillarjs/path-to-regexp) - checked 2026-12-30 (v8 route grammar, named wildcards, and brace-grouped optionals)
- [Express.js Codemod Repository](https://github.com/expressjs/codemod) - checked 2026-12-30 (official codemod usage via `npx codemod @expressjs/<codemod>`)
