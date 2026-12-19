---
id: webpack-4-to-5
title: Upgrade webpack 4 to webpack 5
description: Upgrade a JavaScript project from webpack 4 to webpack 5 and update loaders, plugins, and configuration.
ecosystem: javascript
category: build-tool
risk: high
status: stable
requiresTests: true
tags:
  - webpack
  - build
  - upgrade
source:
  name: webpack
  versionRange: 4.x
target:
  name: webpack
  versionRange: 5.x
applicability:
  files:
    - package.json
    - webpack.config.*
  packageDevDependencies:
    - webpack
  indicators:
    - webpack.config
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert webpack dependency, configuration, and loader changes.
relatedRecipes:
  - node-12-to-18
  - commonjs-to-esm
---

# Upgrade webpack 4 to webpack 5

## Summary

webpack 5 requires Node.js 10 or newer, removes built-in Node.js polyfills,
and changes defaults for caching, asset modules, and minimization. Update
loaders, plugins, and configuration in one isolated migration step.

## When to Use

- `devDependencies` uses `webpack` 4.x.
- The project needs persistent caching or current plugin support.
- The build uses loaders or plugins that only support webpack 5.

## Pre-checks

- Record the current build output, bundle sizes, and build time.
- Find all loaders, plugins, and custom configuration in `webpack.config.*`.
- Find Node.js core module polyfills such as `path`, `crypto`, or `stream`.
- Review split chunks, asset handling, and dev server configuration.
- Confirm the Node.js version is 10 or newer.
- Create a migration branch and a known issues register.

## Breaking Changes and Risks

- webpack 5 requires Node.js 10 or newer.
- Node.js core module polyfills are not included automatically.
- Default minimization uses Terser; custom minimizers can conflict with defaults.
- `optimization.splitChunks` and chunk ID defaults changed.
- Old loaders and plugins can be incompatible with webpack 5.
- Asset modules replace `file-loader`, `url-loader`, and `raw-loader`.
- Persistent caching can expose configuration errors on the first run.

## Migration Steps

1. Create a migration branch and record build stats for comparison.
2. Upgrade `webpack`, `webpack-cli`, and `webpack-dev-server` to current versions.
3. Upgrade loaders and plugins to versions that support webpack 5.
4. Install polyfill packages for Node.js core modules when browser code needs them.
5. Add `resolve.fallback` entries for missing core modules.
6. Replace deprecated asset loaders with asset modules where possible.
7. Update `optimization` settings and remove conflicting minimizer options.
8. Update `webpack.config.*` for changed plugin options.
9. Run the development and production builds and fix errors.
10. Compare bundle sizes, chunk names, and runtime behavior with the baseline.
11. Update CI cache keys for the new build configuration.

## Validation

- Run `npm test` and confirm all tests pass.
- Run `npm run build` and confirm the production build succeeds.
- Start the application and check routes, assets, and dynamic imports.
- Compare bundle size and build time with the recorded baseline.
- Check for warnings about missing polyfills or deprecated options.

## Rollback

Revert the commit that changes webpack dependencies, configuration files, and
loaders or plugins. Regenerate the lockfile, run the build, and confirm the
webpack 4 output is restored.
