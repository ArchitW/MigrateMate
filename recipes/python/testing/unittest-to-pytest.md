---
id: unittest-to-pytest
title: Migrate Python unittest to pytest
description: Adopt pytest incrementally on existing unittest suites, converting assertions, fixtures, and parameterized tests safely.
ecosystem: python
category: testing
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - python
  - pytest
  - unittest
  - testing
  - migration
source:
  name: unittest
  versionRange: "*"
target:
  name: pytest
  versionRange: "*"
applicability:
  files:
    - pyproject.toml
    - requirements.txt
  indicators:
    - "import unittest"
    - "unittest.TestCase"
validation:
  commands:
    - python3 -m pytest
rollback:
  strategy: Revert converted test modules; pytest runs remaining unittest.TestCase suites unchanged.
relatedRecipes:
  - python-3-10-to-3-13
  - golden-master-approval-testing
---

# Migrate Python `unittest` to `pytest`

## Summary

`pytest` discovers and executes existing `unittest.TestCase` classes natively,
so you never need a big-bang rewrite. Switch the runner first, then convert
individual test modules to plain functions, `assert`, and fixtures only where
it reduces boilerplate.

## When to Use

- Test suite uses `unittest.TestCase` and the team wants `pytest` fixtures, parametrization, and richer failure diffs.

## Pre-checks

- Record baseline test count and pass/fail status under `python3 -m unittest`.

## Risks

- `pytest` fixtures cannot be used as parameters to `unittest.TestCase` methods directly (convert the class to standalone test functions first).
- Custom `unittest` test loaders/discovery scripts may silently drop files if test counts are not compared.

## Migration Steps

1. Install `pytest`, run `python3 -m pytest`, and verify the executed test count matches `unittest`.
   - Validation: `python3 -m pytest` passes with matching test count.
   - Exit criteria: CI runs `pytest` over the existing suite unchanged.
2. Convert modules incrementally: replace `self.assertEqual` with plain `assert`, `setUp`/`tearDown` with `@pytest.fixture` + `yield`, and `subTest` loops with `@pytest.mark.parametrize`.
   - Validation: Test count stays equal or higher after each converted file.
   - Exit criteria: Converted tests pass cleanly under `pytest`.

## Validation

- Confirm `python3 -m pytest` test count matches or exceeds the `unittest` baseline.

## Rollback

Revert only the failing test-module conversion commit; `pytest` keeps all
remaining `unittest.TestCase` files green.

## Research

- [pytest Documentation — Running Existing `unittest` Suites](https://docs.pytest.org/en/stable/how-to/unittest.html) - checked 2026-12-30 (official `unittest` compatibility and gradual conversion guidance)
