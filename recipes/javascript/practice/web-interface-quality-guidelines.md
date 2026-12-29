---
id: web-interface-quality-guidelines
title: Web Interface Quality and UX Guidelines
description: Audit web interfaces for form ergonomics, responsive layouts, accessible semantics, focus visibility, and safe motion handling.
ecosystem: javascript
category: practice
risk: low
status: stable
requiresTests: false
tags:
  - ui
  - accessibility
  - frontend
applicability:
  files:
    - package.json
  indicators:
    - react
    - nextjs
    - vue
    - angular
    - svelte
validation:
  commands:
    - npm test
rollback:
  strategy: Adjust UI markup or CSS rules per affected view without breaking semantic controls.
relatedRecipes:
  - accessibility-wcag-audit
  - react-architecture-review
---

# Web Interface Quality and UX Guidelines

## Summary

Verify web templates and interactive components handle keyboard focus, forms, responsive widths, empty states, and reduced-motion preferences cleanly.

## When to Use

- Before releasing UI changes, design-system updates, or frontend framework migrations.

## Steps

1. Ensure forms validate inline on submit, preserve user input on error, and map controls to real `<label>` elements.
2. Verify responsive containers prevent horizontal overflow across mobile and desktop viewports.
3. Keep visible `:focus-visible` outlines, accessible button names on icon controls, and non-broken link navigation.
4. Respect `prefers-reduced-motion` for transitions and avoid layout shifts when loading async content.

## Validation

Run automated UI tests, lint/a11y rules, and production build checks.

## Rollback

Revert affected template styles or component markup independently per page.
