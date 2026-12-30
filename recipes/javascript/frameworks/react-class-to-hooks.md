---
id: react-class-to-hooks
title: Refactor React Class Components to Function Components and Hooks
description: Convert React class components to function components with hooks incrementally, keeping behavior identical behind React Testing Library tests.
ecosystem: javascript
category: framework
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - react
  - hooks
  - refactoring
  - migration
source:
  name: react-class-components
  versionRange: "*"
target:
  name: react-hooks
  versionRange: ">=16.8"
applicability:
  files:
    - package.json
  packageDependencies:
    - react
  indicators:
    - "extends Component"
    - "extends React.Component"
    - "componentDidMount"
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Revert individual component conversion commits while keeping converted sibling components and tests intact.
relatedRecipes:
  - enzyme-to-testing-library
  - react-composition-patterns
---

# Refactor React Class Components to Function Components and Hooks

## Summary

Function components with hooks are the standard authoring model in modern
React. Converting class components incrementally behind behavior-focused tests
reduces boilerplate, eliminates `this` binding bugs, and unlocks hook-based
composition. Do **not** rewrite Error Boundaries (`componentDidCatch` /
`getDerivedStateFromError`), which remain class-only in React.

## When to Use

- React is `>= 16.8` and components still extend `React.Component` or `React.PureComponent`.
- Existing tests verify user-visible behavior (if stuck on Enzyme, run `enzyme-to-testing-library` first).

## Pre-checks

- Confirm React Testing Library (or equivalent user-behavior tests) covers each component before converting it; do not convert untested complex classes blindly.
- Flag Error Boundaries (`componentDidCatch` / `getDerivedStateFromError`) and keep them as classes.
- Flag components using refs exposed to parent `instance()` methods (`useImperativeHandle` may be needed or refactor parent seam).
- Create a migration branch and baseline tag.

## Risks

- `useEffect` dependency arrays behave differently from `componentDidMount` + `componentDidUpdate`: missing dependencies cause stale closures; overly broad dependencies cause infinite loops.
- `this.setState` merges partial objects automatically; `useState` replaces state wholesale.
- Moving lifecycle logic and changing visual behavior in the same commit hides regressions.
- Converting Error Boundaries removes error-catching behavior because no hook equivalent exists for `componentDidCatch`.

## Migration Steps

1. Confirm user-behavior tests pass for the target component (run `enzyme-to-testing-library` first if tests call `.state()` or `.instance()`).
   - Validation: `npm test` passes for the target component.
   - Exit criteria: Behavior is pinned without depending on class internals.
2. Convert one leaf component from `class` to function: map `this.state` to `useState` (or `useReducer` for coupled transitions) and `this.props` to function parameters.
   - Validation: `npm test` passes for the converted component.
   - Exit criteria: State updates preserve full object shape (no lost fields from non-merging `useState`).
3. Map lifecycle methods (`componentDidMount`, `componentDidUpdate`, `componentWillUnmount`) to `useEffect` with explicit dependency arrays and cleanup functions; replace instance fields with `useRef`.
   - Validation: Lint (`react-hooks/exhaustive-deps`) and component tests pass.
   - Exit criteria: Zero stale closures, double-fires, or leaked subscriptions.
4. Extract repeated stateful logic into custom hooks in a **separate** commit (Two-Hats discipline).
   - Validation: `npm test && npm run build` exits `0`.
   - Exit criteria: Behavior matches baseline with cleaner hook composition.
5. Repeat component by component, leaving Error Boundaries as class components.

## Validation

- Run `npm test` and `npm run build`.
- Run ESLint hooks checks if configured.
- Verify components behave properly under React `StrictMode` (effect cleanup runs cleanly).

## Rollback

Revert only the failing component's commit. Class and function components
coexist seamlessly in React, so rollback does not affect other converted files.

## Research

- [React Reference — `Component`](https://react.dev/reference/react/Component) - checked 2026-12-30 (legacy class API and Error Boundary exception)
- [React Reference — Built-in Hooks](https://react.dev/reference/react/hooks) - checked 2026-12-30 (`useState`, `useEffect`, `useRef`, `useReducer`)
