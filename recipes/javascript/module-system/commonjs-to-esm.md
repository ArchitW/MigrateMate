---
id: commonjs-to-esm
title: Migrate CommonJS to ES Modules
description: Convert a CommonJS Node.js project to ES Modules incrementally with tests and rollback safety.
ecosystem: javascript
category: module-system
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - commonjs
  - esm
  - modules
source:
  name: commonjs
  versionRange: "*"
target:
  name: esm
  versionRange: "*"
applicability:
  files:
    - package.json
  indicators:
    - "require("
    - "module.exports"
    - "exports."
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert module configuration, file extensions, and syntax changes to CommonJS.
relatedRecipes:
  - add-characterization-tests
  - node-12-to-18
---

# Migrate CommonJS to ES Modules

## Summary

ES Modules are the standard module system for Node.js and modern bundlers.
This recipe converts a CommonJS project to ES Modules in small steps while
keeping behavior stable and easy to roll back.

## When to Use

- Source files use `require`, `module.exports`, or `exports.`.
- The project needs top-level `await`, better tree shaking, or browser-compatible code.
- Dependencies are moving to ESM-only releases.

## Pre-checks

- Confirm characterization tests cover critical flows and run in CI.
- Check the Node.js version: ESM is stable on Node.js 14 and newer.
- List tools that read source files: bundler, test runner, linter, and scripts.
- Find `__dirname`, `__filename`, and `require.resolve` usage.
- Review package imports and circular dependencies.
- Create a migration branch and a known issues register.

## Risks

- Mixed CommonJS and ESM packages can fail with `ERR_REQUIRE_ESM`.
- **Dual-package hazard:** publishing or consuming both CJS and ESM entrypoints for the same stateful package can load two separate module instances in one process, breaking `instanceof` checks, singletons, React contexts, and internal registries.
- Conditional `exports` ordering (`import` vs `require` vs `default`) can route tools or Node.js to the wrong entrypoint.
- `__dirname` and `__filename` do not exist in ES Modules.
- JSON imports need an import attribute or file system read.
- Bundlers, test runners, and linters can need configuration changes.
- Relative imports can need file extensions in Node.js ESM.

## Migration Steps

1. Create a migration branch and tag the current state for rollback.
2. Run the test suite and record the baseline.
3. Choose the migration approach: add `"type": "module"` to `package.json` or
   rename files from `.js` to `.mjs`.
4. Update `package.json` with `"type": "module"` when all files move together.
5. Rename files to `.mjs` for an incremental migration, or keep `.js` with
   `"type": "module"`.
6. Convert `require()` calls to `import` statements, starting with leaf modules.
7. Convert `module.exports` and `exports.` to `export` declarations.
8. Replace `__dirname` and `__filename` with `import.meta.url` and `fileURLToPath`.
9. Add file extensions to relative imports when Node.js requires them.
10. Update test, build, and lint configuration for ESM.
11. Run tests and search for remaining CommonJS syntax.

## Validation

- Run `npm test` and confirm all tests pass.
- Run `npm run build` and confirm output modules load correctly.
- Start the application and check startup logs for module errors.
- Search for remaining CommonJS syntax: `rg "require\\(|module\\.exports|exports\\."`.
- Confirm `package.json` type and file extensions match the chosen approach.

## Rollback

Revert the commit that changes `package.json`, file extensions, and module
syntax. Remove `"type": "module"` or restore `.js` files, then run tests to
confirm the CommonJS build is restored.

## Research

- [Node.js Documentation — ECMAScript Modules](https://nodejs.org/api/esm.html) - checked 2026-12-30 (official ESM resolution, file extensions, and `import.meta.url`)
- [Node.js Documentation — Packages & Dual Package Hazard](https://nodejs.org/api/packages.html) - checked 2026-12-30 (conditional `exports` and dual CJS/ESM package hazard guidance)
