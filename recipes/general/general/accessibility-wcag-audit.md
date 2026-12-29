---
id: accessibility-wcag-audit
title: Web Accessibility WCAG Conformance Audit
description: Audit and fix keyboard navigation, semantic HTML, form labels, color contrast, and screen reader landmarks.
ecosystem: general
category: general
risk: low
status: stable
requiresTests: false
tags:
  - accessibility
  - wcag
  - frontend
applicability:
  indicators:
    - javascript
    - typescript
    - php
    - react
    - nextjs
    - vue
    - angular
    - svelte
validation:
  commands:
    - git diff --stat
rollback:
  strategy: Adjust ARIA attributes or styling tokens per affected component without removing semantic markup.
relatedRecipes:
  - web-interface-quality-guidelines
  - senior-code-review
---

# Web Accessibility WCAG Conformance Audit

## Summary

Ensure user-facing templates and components support keyboard users, assistive technology, and WCAG AA contrast and semantics.

## When to Use

- Before shipping user-facing web forms, tables, modals, or navigation changes.

## Steps

1. Replace clickable non-interactive elements (`<div>`, `<span>`) with semantic `<button>` and `<a href>` controls.
2. Associate every `<input>`, `<select>`, and `<textarea>` with a visible `<label>` and clear error feedback.
3. Verify full keyboard reachability (`Tab`, `Enter`, `Escape`) and visible focus rings across interactive flows.
4. Ensure meaningful `alt` text on images, valid heading hierarchy, and >= 4.5:1 text color contrast.

## Validation

Verify keyboard-only navigation, HTML landmark structure, and automated accessibility lint/audit checks.

## Rollback

Restore component markup incrementally if a refactor impacts layout while preserving semantic controls and labels.
