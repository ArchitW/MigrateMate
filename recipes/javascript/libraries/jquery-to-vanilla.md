---
id: jquery-to-vanilla
title: Migrate jQuery to Vanilla DOM and Fetch APIs
description: Incrementally replace jQuery selectors, events, classes, and AJAX calls with standard DOM and Fetch APIs behind characterization-test seams.
ecosystem: javascript
category: library
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - jquery
  - dom
  - fetch
  - migration
  - characterization
source:
  name: jquery
  versionRange: "*"
target:
  name: web-platform
  versionRange: modern-browsers
applicability:
  files:
    - package.json
  packageDependencies:
    - jquery
  indicators:
    - "$("
    - "jQuery("
    - "$.ajax"
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Restore jQuery for the reverted feature module while keeping migrated modules and characterization tests intact.
relatedRecipes:
  - add-characterization-tests
  - golden-master-approval-testing
---

# Migrate jQuery to Vanilla DOM and Fetch APIs

## Summary

Modern browsers support standard DOM querying, class manipulation, event
delegation, and `fetch()` natively. Because jQuery usage tends to sit at UI
interaction seams, this migration is a strong demo for **characterization
tests (`T-001`)**: pin observable DOM and network outcomes first, then replace
one feature seam at a time while jQuery remains loaded for untouched modules.

## When to Use

- `package.json` depends on `jquery` (or scripts load jQuery globally).
- Code uses `$()`, `$.ajax`, `.on()`, `.addClass()`, `.toggle()`, or simple animations.
- Target browsers no longer require legacy IE workarounds.

## Pre-checks

- Inventory all jQuery call sites and third-party jQuery plugins (datepickers, modals, DataTables).
- Confirm browser support requirements.
- Use `suggest_seams` / characterization tests to pin DOM mutations and AJAX request/response behavior before editing.
- Create a migration branch and baseline tag.

## Risks

- jQuery silently tolerates empty collections (`$('.missing').addClass('x')` is a no-op); naive `document.querySelector()` throws `TypeError` on `null`.
- jQuery `$.ajax` parses JSON automatically and handles form-encoding differently from raw `fetch()`.
- jQuery plugins often expect `window.$` / `window.jQuery` globally and break if removed before replacing plugins.
- Event delegation differences (`$(parent).on('click', '.child', fn)`) require `event.target.closest('.child')` in vanilla JS.

## Migration Steps

1. Pin current DOM updates, click/submit handlers, and AJAX payloads with characterization tests (`T-001`).
   - Validation: `npm test` passes against current jQuery handlers.
   - Exit criteria: Observable DOM and network behavior is locked by tests.
2. Replace simple selectors and class/attribute helpers in one module (`document.querySelector` / `querySelectorAll` with null guards, `classList`, `dataset`).
   - Validation: Module tests pass without touching unrelated modules.
   - Exit criteria: Zero `$()` calls remain in the migrated module.
3. Replace event bindings (`on`/`off`) using `addEventListener` and `event.target.closest()` for delegated handlers.
   - Validation: Interaction tests verify delegated clicks and dynamically inserted elements.
   - Exit criteria: Event behavior matches characterization tests.
4. Replace `$.ajax` / `$.get` / `$.post` with `fetch()` behind a thin helper checking `response.ok` and matching headers/content types.
   - Validation: Network-mocked tests confirm request URL, method, headers, body, and non-2xx error handling.
   - Exit criteria: AJAX module uses `fetch()` cleanly.
5. Replace or isolate remaining jQuery plugins; once zero imports or global references remain, remove `jquery` from `package.json` / script tags.
   - Validation: `npm ls jquery` returns empty; `rg "\\$\\(|jQuery\\("` returns zero app matches; `npm test && npm run build` exits `0`.
   - Exit criteria: Application runs cleanly without jQuery.

## Validation

- Run `npm test` and `npm run build`.
- Search for remaining `$()` / `jQuery()` calls and `jquery` dependencies.
- Smoke-test forms, modals, and dynamically rendered lists across supported browsers.

## Rollback

Revert only the failing module's commit; jQuery stays available until Step 5
removes it. Keep newly added characterization tests across any rollback.

## Research

- [MDN — `Document.querySelector()`](https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelector) - checked 2026-12-30 (standard DOM selector replacement and `null` return behavior)
- [MDN — Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API) - checked 2026-12-30 (standard `fetch()` replacement for `$.ajax`)
