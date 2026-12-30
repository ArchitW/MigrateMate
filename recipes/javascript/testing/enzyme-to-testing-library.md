---
id: enzyme-to-testing-library
title: Migrate Enzyme to React Testing Library
description: Replace Enzyme with React Testing Library to test user behavior and unblock React 18+ upgrades and T-001 characterization tests.
ecosystem: javascript
category: testing
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - enzyme
  - react-testing-library
  - react
  - testing
  - characterization
source:
  name: enzyme
  versionRange: "*"
target:
  name: "@testing-library/react"
  versionRange: "*"
applicability:
  files:
    - package.json
  packageDevDependencies:
    - enzyme
  indicators:
    - "enzyme"
    - "shallow("
    - "mount("
    - "enzyme-adapter"
validation:
  commands:
    - npm test
rollback:
  strategy: Restore Enzyme and adapter packages, revert converted test files, and keep RTL installed alongside until migration resumes.
relatedRecipes:
  - add-characterization-tests
  - jest-26-to-29
---

# Migrate Enzyme to React Testing Library

## Summary

Enzyme has no official support or adapter for React 18 or newer. Migrating to
React Testing Library (RTL) unblocks React upgrades and **directly unblocks
`T-001` characterization tests** on legacy React repositories so components can
be pinned safely before refactoring.

This migration requires a mental-model shift: move from **white-box testing of
component internals** (internal state, class methods, CSS selectors, shallow
rendering) to **black-box testing of user behavior** (accessible DOM queries,
real events, visible output). In particular, `wrapper.instance()` has **no RTL
equivalent by design** — this is intentional, not an oversight.

## When to Use

- `package.json` includes `enzyme` or an `enzyme-adapter-*` package.
- The team plans to upgrade React to 18+ or modernize test suites.
- A legacy React repository cannot satisfy `T-001` characterization-test gates because existing Enzyme tests break or cannot run under the target React version.

## Pre-checks

- Confirm existing Enzyme tests run on the current React version and record the baseline result.
- Count usages of `shallow`, `mount`, `.state()`, `.setState()`, `.instance()`, `.simulate()`, and `.find()`.
- Identify pure business logic tested only via `wrapper.instance()` so it can be extracted and unit-tested directly.
- Confirm your test runner environment uses `jsdom` (for example `jest-environment-jsdom`).
- Create a migration branch and tag the current baseline.

## Risks

- Rewriting tests that assert internal implementation details (`.state()`, `.instance()`, shallow child props) requires redesigning assertions around observable DOM output.
- Tests relying on `shallow()` can fail initially under RTL's full `render()` if child components require context providers or mocks.
- `userEvent` interactions are asynchronous; forgetting `await` leads to flaky assertions.
- Rewriting tests and changing production code in the same commit hides regressions; keep test conversions behavior-preserving.

## Migration Steps

1. Create a migration branch and record a baseline tag.
   - Validation: `git status` shows a clean branch and tag exists.
   - Exit criteria: Rollback point is recorded before test changes.
2. Install `@testing-library/react` (plus `@testing-library/user-event` and `@testing-library/jest-dom` if desired) **alongside** Enzyme so suites can migrate incrementally.
   - Validation: `npm ls @testing-library/react` succeeds without peer conflicts.
   - Exit criteria: Both Enzyme and RTL tests can execute in the same test run.
3. Convert leaf/presentational test files first: replace `shallow()` / `mount()` with `render()`, and replace class/component selectors with accessible queries (`getByRole`, `getByLabelText`, `getByText`).
   - Validation: `npm test` passes for converted files alongside remaining Enzyme files.
   - Exit criteria: First batch of files tests rendered output without Enzyme.
4. Replace `wrapper.simulate(...)` with `await userEvent.*(...)` (or `fireEvent` when lower-level events are needed).
   - Validation: `npm test` passes with no `act(...)` warnings.
   - Exit criteria: User interactions execute asynchronously and deterministically.
5. Eliminate `.state()`, `.setProps()`, and `.props()` assertions by driving inputs through user actions or re-rendering with `rerender(<Comp ... />)` and asserting visible DOM changes.
   - Validation: Search converted files for `.state(`, `.setState(`, `.setProps(`.
   - Exit criteria: Converted tests assert user-observable behavior only.
6. Eliminate `.instance()` calls (no RTL equivalent exists by design): drive behavior through UI events, or extract pure logic into standalone functions with direct unit tests.
   - Validation: Search converted files for `.instance(`.
   - Exit criteria: Zero `.instance()` calls remain in migrated test files.
7. Run the full suite after migrating remaining files, verify `T-001` characterization coverage for legacy React flows, then remove `enzyme` and adapter packages from `package.json`.
   - Validation: `npm test` passes and `npm ls enzyme` returns empty.
   - Exit criteria: No Enzyme dependencies or imports remain, and `T-001` baseline tests run cleanly on RTL.

## Validation

- Run `npm test` and confirm all migrated tests pass.
- Search for remaining Enzyme imports: `rg "from ['\"]enzyme['\"]|require\\(['\"]enzyme['\"]\\)"`.
- Confirm `npm ls enzyme` returns empty.
- Check test output for unhandled `act(...)` warnings.

## Rollback

Because RTL runs alongside Enzyme during migration, revert only the individual
test-file conversion commit(s) if a test proves incorrect. If full rollback is
required, restore `enzyme` and its adapter in `package.json`, regenerate the
lockfile, and re-run `npm test`.

## Research

- [Testing Library — Migrate from Enzyme](https://testing-library.com/docs/react-testing-library/migrate-from-enzyme/) - checked 2026-12-30 (official migration guide and black-box philosophy)
- [Testing Library — React Intro](https://testing-library.com/docs/react-testing-library/intro/) - checked 2026-12-30 (official RTL setup and guiding principles)
- [Enzyme Repository](https://github.com/enzymejs/enzyme) - checked 2026-12-30 (lack of official React 18+ adapter support)
