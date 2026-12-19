---
id: replace-node-sass-with-sass
title: Replace node-sass with Dart Sass
description: Replace the deprecated node-sass package with the Dart Sass sass package.
ecosystem: javascript
category: library
risk: medium
status: stable
requiresTests: true
tags:
  - node-sass
  - sass
  - deprecated
  - styles
source:
  name: node-sass
  versionRange: "*"
target:
  name: sass
  versionRange: "*"
applicability:
  files:
    - package.json
  packageDependencies:
    - node-sass
  packageDevDependencies:
    - node-sass
  indicators:
    - node-sass
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert dependency and Sass configuration changes to node-sass.
relatedRecipes:
  - node-12-to-18
---

# Replace `node-sass` with Dart Sass

## Summary

`node-sass` is deprecated and needs native bindings that break across Node.js
versions. The `sass` package (Dart Sass) is the official replacement. It is
faster, has no native bindings, and supports the same Sass features.

## When to Use

- `node-sass` is in `dependencies` or `devDependencies`.
- The build fails because native bindings do not match the Node.js version.
- The project uses a bundler with a `sass-loader` or similar Sass integration.

## Pre-checks

- Find all `node-sass` usages in `package.json`, build config, and CI.
- Check for native bindings or `node-sass` binary install scripts.
- Review Sass features that changed between LibSass and Dart Sass.
- Confirm the bundler loader accepts the `sass` package.
- Run the build and tests to record the current CSS output baseline.

## Risks

- Deprecated Sass syntax and division behavior can produce small output changes.
- Custom importer functions and loader options can differ in Dart Sass.
- CSS output ordering can change and affect visual tests.

## Migration Steps

1. Create a migration branch and record the current CSS output.
2. Uninstall `node-sass` from dependencies and devDependencies.
3. Install `sass` as a dev dependency.
4. Update build config and loaders to use `sass` instead of `node-sass`.
5. Update imports in JavaScript and Sass files from `node-sass` to `sass`.
6. Fix deprecated Sass syntax and division warnings.
7. Remove `node-sass` references from CI cache and install scripts.
8. Regenerate the lockfile and confirm no native binding install runs.
9. Run the build and compare CSS output with the baseline.

## Validation

- Run `npm test` and confirm tests pass.
- Run `npm run build` and confirm styles compile without warnings.
- Compare built CSS size and selectors with the baseline.
- Run `npm ls node-sass` and confirm no references remain.

## Rollback

Revert the commit that changes dependency files, build configuration, and
imports. Reinstall dependencies with `node-sass`, regenerate the lockfile, and
confirm the previous build output is restored.
