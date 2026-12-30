---
id: setup-py-to-pyproject-toml
title: Migrate setup.py / setup.cfg to pyproject.toml
description: Move legacy Python packaging metadata from setup.py/setup.cfg to PEP 621 pyproject.toml to survive Python 3.12+ distutils removal.
ecosystem: python
category: build-tool
risk: low
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - python
  - packaging
  - pyproject
  - migration
source:
  name: setup.py
  versionRange: "*"
target:
  name: pyproject.toml
  versionRange: "pep-621"
applicability:
  files:
    - setup.py
    - setup.cfg
  indicators:
    - "from distutils.core import setup"
    - "from setuptools import setup"
validation:
  commands:
    - python3 -m pytest
rollback:
  strategy: Restore setup.py and remove the migrated pyproject.toml packaging section.
relatedRecipes:
  - python-3-10-to-3-13
---

# Migrate `setup.py` / `setup.cfg` to `pyproject.toml`

## Summary

Python `3.12` removed `distutils` (PEP 632), and modern Python packaging
standardizes project metadata in `[project]` tables inside `pyproject.toml`
(PEP 621) with an explicit `[build-system]` declaration.

## When to Use

- Repository relies on `setup.py` or `setup.cfg` for package metadata and dependencies.

## Pre-checks

- Record current built wheel/sdist metadata and entrypoints (`console_scripts`).
- Identify dynamic logic in `setup.py` (custom C extensions, runtime version reading).

## Risks

- Dropping `MANIFEST.in` or package-data settings accidentally omits non-Python assets from built wheels.
- Missing `[build-system]` triggers unexpected backend defaults.

## Migration Steps

1. Add `[build-system]` (for example `setuptools` or your chosen backend) and `[project]` metadata (`name`, `version`, `requires-python`, `dependencies`, `[project.optional-dependencies]`, `[project.scripts]`) to `pyproject.toml`.
   - Validation: Build a wheel/sdist with `python3 -m build` and inspect its contents (`METADATA` and file list).
   - Exit criteria: Built artifacts match baseline metadata and included data files.
2. Test editable install (`pip install -e .`) and run the test suite.
   - Validation: `python3 -m pytest` exits `0`.
   - Exit criteria: Install, imports, and console scripts match baseline.
3. Remove `setup.py` / `setup.cfg` (or keep a minimal shim only if custom C-extension build hooks remain).
   - Validation: Clean build succeeds in CI.
   - Exit criteria: Packaging metadata lives solely in `pyproject.toml`.

## Validation

- Confirm built wheel/sdist contents match baseline and `python3 -m pytest` passes.

## Rollback

Revert the commit removing `setup.py` / `setup.cfg` and restore the previous build config.

## Research

- [Python Packaging Guide — Writing `pyproject.toml`](https://packaging.python.org/en/latest/guides/writing-pyproject-toml/) - checked 2026-12-30 (official PEP 621 metadata and build-system guide)
- [PEP 632 — Deprecate `distutils`](https://peps.python.org/pep-0632/) - checked 2026-12-30 (`distutils` removal in Python `3.12`)
