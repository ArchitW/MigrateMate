---
id: vue-2-to-3
title: Upgrade Vue 2 to Vue 3
description: Migrate an EOL Vue 2.x application to Vue 3 using the official Migration Build (@vue/compat), handling breaking API and ecosystem changes.
ecosystem: javascript
category: framework
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - vue
  - framework
  - upgrade
  - migration
source:
  name: vue
  versionRange: "2.x"
target:
  name: vue
  versionRange: "3.x"
applicability:
  files:
    - package.json
  packageDependencies:
    - vue
  indicators:
    - '"vue":'
    - "new Vue("
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert vue, @vue/compat, router/store companion upgrades, and template changes to the Vue 2 baseline tag.
relatedRecipes:
  - webpack-to-vite
  - add-characterization-tests
---

# Upgrade Vue 2 to Vue 3

> **EOL Warning:** Vue `2.7` reached end of life (EOL) on **2023-12-31** and no longer receives updates or security fixes. Vue `3.x` is the maintained release line.
> Source (checked 2026-12-30): [endoflife.date — Vue](https://endoflife.date/vue).

## Summary

Vue 3 replaces the Vue 2 Options/global API bootstrap with `createApp()`, removes
filters, event-bus instance methods (`$on`, `$off`, `$once`), and legacy
`v-model` defaults, and updates companion libraries (Vue Router, Vuex/Pinia).
Use the official Vue 3 Migration Build (`@vue/compat`) to fix breaking changes
incrementally rather than rewriting everything at once.

## When to Use

- `package.json` depends on `vue` `2.x`.
- Code uses `new Vue(...)`, `Vue.use(...)`, `Vue.filter(...)`, or `$on`/`$off`/`$once`.

## Pre-checks

- Confirm the project is on Vue `2.7` (or latest `2.6`) with passing baseline tests.
- Audit third-party Vue 2 plugins/UI libraries for Vue 3-compatible versions.
- Note any IE11 requirements (Vue 3 does not support IE11).
- Create a migration branch and baseline tag.

## Risks

- Global API changes (`new Vue`, `Vue.use`, `Vue.component`, `Vue.mixin`, `Vue.prototype`) require migrating to `createApp()`.
- Removed features (`$on`/`$off`/`$once`, filters, inline templates, `.sync` modifier, keyCode modifiers) break runtime behavior.
- `v-model` prop/event defaults changed (`value`/`input` → `modelValue`/`update:modelValue`).
- Third-party UI libraries lacking Vue 3 releases can block removal of `@vue/compat`.

## Migration Steps

1. Create a migration branch and tag the current Vue 2 baseline.
   - Validation: `git status` shows a clean branch and tag exists.
   - Exit criteria: Rollback point is recorded.
2. Confirm characterization tests cover critical components, routing, forms, and state flows.
   - Validation: `npm test` passes on Vue 2.
   - Exit criteria: Baseline UI behavior is pinned.
3. Install `vue@3` and `@vue/compat` configured per the official Migration Build guide, and update build/template compiler tooling.
   - Validation: `npm run build` succeeds under `@vue/compat`.
   - Exit criteria: App boots on Vue 3 compatibility mode with deprecation warnings visible.
4. Migrate global bootstrap (`new Vue` → `createApp`), companion packages (`vue-router`, `vuex`/Pinia), and removed APIs (`$on`/`$off`/`$once`, filters, `v-model` bindings) module by module.
   - Validation: `npm test` passes after each migrated group of warnings.
   - Exit criteria: Runtime compat warnings reach zero for application code.
5. Remove `@vue/compat`, switch fully to native Vue 3, and run full test, build, and staging smoke checks.
   - Validation: `npm ls @vue/compat` returns empty; `npm test && npm run build` exits `0`.
   - Exit criteria: Application runs cleanly on Vue 3 with zero compat shims.

## Validation

- Run `npm test` and `npm run build`.
- Confirm `@vue/compat` is removed (`npm ls @vue/compat`).
- Check browser console and server logs for Vue migration/deprecation warnings.

## Rollback

Revert the `@vue/compat` / Vue 3 upgrade commits and restore the Vue 2
`package.json` and lockfile. Retain newly added characterization tests on a
separate commit so they remain useful during rollback.

## Research

- [Vue 3 Migration Guide](https://v3-migration.vuejs.org/) - checked 2026-12-30 (official Migration Build and breaking changes)
- [endoflife.date — Vue](https://endoflife.date/vue) - checked 2026-12-30 (Vue 2.7 EOL `2023-12-31`, Vue 3.5 active)
