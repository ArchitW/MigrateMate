---
id: python-3-10-to-3-13
title: Staged Upgrade Python 3.10 to Python 3.13
description: Upgrade an EOL Python 3.10 codebase to Python 3.13 in three reversible minor hops (3.10→3.11→3.12→3.13), handling distutils and PEP 594 removals.
ecosystem: python
category: runtime
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: python
  cycle: "3.13"
tags:
  - python
  - runtime
  - upgrade
  - pep-594
  - pep-632
source:
  name: python
  versionRange: "3.10"
target:
  name: python
  versionRange: "3.13"
applicability:
  files:
    - pyproject.toml
    - requirements.txt
    - .python-version
    - Dockerfile
  indicators:
    - "3.10"
    - "python:3.10"
validation:
  commands:
    - python3 -m pytest
rollback:
  strategy: Revert the failing phase commit, restore the prior Python minor version pin/image, and reinstall locked wheels.
relatedRecipes:
  - python-2-to-3
  - django-2-2-to-5-2
---

# Staged Upgrade Python 3.10 to Python 3.13

> **Urgency:** Python 3.10 reached end of life (EOL) on **2026-10-01** and no longer receives security fixes. Python 3.13 receives support through **2029-10-31**.
> **`2to3` constraint:** Python 3.13 removed `lib2to3` and the `2to3` CLI. Run any legacy `2to3` workflow on **Python `<= 3.12`**.
> **Django interlock:** If this repository uses Django, read [`django-2-2-to-5-2`](../frameworks/django-2-2-to-5-2.md) and confirm Python↔Django compatibility before each minor hop.

## Summary

Upgrade Python 3.10 to Python 3.13 across three small phases:
`3.10→3.11`, `3.11→3.12` (led by `distutils` and `imp` removals), and
`3.12→3.13` (led by PEP 594 dead-battery and `lib2to3`/`2to3` removals).

## When to Use

- `pyproject.toml`, `.python-version`, `Dockerfile`, or CI workflows pin Python `3.10`.
- A Python 2→3 port has already reached a modern Python 3.x line (otherwise start with [`python-2-to-3`](python-2-to-3.md)).

## Pre-checks

- Confirm tests pass on Python 3.10 and record the baseline result.
- Audit third-party dependencies for Python 3.11, 3.12, and 3.13 wheel availability.
- Search source and dependencies for `distutils`, `imp`, `lib2to3`, `2to3`, and PEP 594 modules (`cgi`, `cgitb`, `telnetlib`, `imghdr`, `sndhdr`, `aifc`, `audioop`, `chunk`, `crypt`, `mailcap`, `msilib`, `nis`, `nntplib`, `ossaudiodev`, `pipes`, `spwd`, `sunau`, `uu`, `xdrlib`).
- Create a migration branch and baseline tag.

## Risks

- **3.12 (`distutils` & `imp` removed — PEP 632):** legacy `setup.py` builds and packages importing `distutils` or `imp` fail with `ModuleNotFoundError`. Replace `distutils` builds with `setuptools` / `pyproject.toml`, `distutils.version` with `packaging.version`, and `imp` with `importlib`.
- **3.13 (PEP 594 dead batteries & `lib2to3`/`2to3` removed):** importing removed stdlib modules (`cgi`, `cgitb`, `telnetlib`, `crypt`, `imghdr`, `pipes`, `uu`, etc.) raises `ModuleNotFoundError`; the `2to3` CLI is gone.
- Native C extensions may require newer package releases with prebuilt wheels for each minor version.

## Migration Steps

### Phase 1: Python 3.10 → 3.11

1. **Pre-checks & wheel audit:** Confirm every direct dependency ships Python 3.11-compatible releases/wheels.
   - Validation: Dependency resolution dry-run succeeds under Python 3.11.
   - Exit criteria: No blocked native extensions on Python 3.11.
2. **Switch & test:** Update local/CI/Docker version pins to Python 3.11 and run the test suite with `-W default` to capture deprecation warnings (including PEP 594 and `distutils` notices).
   - Validation: `python3 -W default -m pytest` exits `0` on Python 3.11.
   - Exit criteria: Tests pass and deprecation warnings are logged in `known-issues.md`.
3. **Rollback:** Revert the Phase 1 version-pin commit and restore Python 3.10.

### Phase 2: Python 3.11 → 3.12 (`distutils` & `imp` removal first)

1. **Pre-checks & wheel audit:** Search for `distutils` (PEP 632) and `imp` in application code and build scripts; verify Python 3.12 wheel availability.
   - Validation: `rg "^\s*(import|from)\s+(distutils|imp)\b"` reviewed and dependencies checked for Python 3.12.
   - Exit criteria: All `distutils` / `imp` usages have replacements planned (`setuptools`, `packaging`, `importlib`).
2. **Fix removals & switch:** Replace `distutils` / `imp` imports, update pins to Python 3.12, rebuild environments, and run the test suite.
   - Validation: `python3 -W default -m pytest` exits `0` on Python 3.12.
   - Exit criteria: Clean install/build and passing test suite with zero `distutils`/`imp` errors.
3. **Rollback:** Revert the Phase 2 commits and restore Python 3.11.

### Phase 3: Python 3.12 → 3.13 (PEP 594 dead batteries & `lib2to3`/`2to3`)

1. **Pre-checks & wheel audit:** Audit imports for PEP 594 removed modules and confirm zero CI/build scripts invoke `2to3` or `lib2to3`; verify Python 3.13 wheel availability.
   - Validation: Search for PEP 594 module imports and `2to3` CLI calls; check dependency releases for Python 3.13.
   - Exit criteria: Every affected module or script has a verified replacement (or maintained PyPI backport).
2. **Fix removals & switch:** Replace removed stdlib modules, update pins to Python 3.13, run the full test suite, and perform staging smoke tests.
   - Validation: `python3 -m pytest` exits `0` on Python 3.13.
   - Exit criteria: Tests, builds, and staging smoke checks pass on Python 3.13.
3. **Rollback:** Revert the Phase 3 commits and restore Python 3.12.

## Forward Note

Python 3.13 is the conservative landing target (EOL `2029-10-31`). Newer
supported releases are **Python 3.14** (released `2025-10-07`, EOL
`2030-10-31`) and **Python 3.15** (released `2026-10-09`, EOL `2031-10-31`).
Plan those hops separately after Python 3.13 stabilizes and third-party wheels
catch up.

## Validation

- Confirm `python3 --version` reports `3.13.x` locally, in CI, and in production images.
- Run `python3 -W default -m pytest` and confirm zero failures.
- Confirm builds install cleanly without relying on stdlib `distutils`, `imp`, or `lib2to3`/`2to3`.

## Rollback

Revert only the failing minor-hop commit, restore the prior Python version pin
in `.python-version`, `pyproject.toml`, Docker, and CI, and reinstall the
corresponding lockfile/environment.

## Research

- [endoflife.date — Python](https://endoflife.date/python) - checked 2026-12-30 (Python 3.10 EOL `2026-10-01`, 3.11 EOL `2027-10-31`, 3.12 EOL `2028-10-31`, 3.13 EOL `2029-10-31`, 3.14 EOL `2030-10-31`, 3.15 EOL `2031-10-31`)
- [Python Release Versions (Devguide)](https://devguide.python.org/versions/) - checked 2026-12-30 (official support schedule)
- [What's New in Python 3.11](https://docs.python.org/3/whatsnew/3.11.html) - checked 2026-12-30 (3.11 changes and deprecations)
- [What's New in Python 3.12](https://docs.python.org/3/whatsnew/3.12.html) - checked 2026-12-30 (PEP 632 `distutils` and `imp` removals)
- [What's New in Python 3.13](https://docs.python.org/3/whatsnew/3.13.html) - checked 2026-12-30 (PEP 594 dead-battery and `lib2to3`/`2to3` removals)
- [What's New in Python 3.14](https://docs.python.org/3/whatsnew/3.14.html) - checked 2026-12-30 (next supported release reference)
- [PEP 594 — Removing dead batteries](https://peps.python.org/pep-0594/) - checked 2026-12-30 (complete list of removed stdlib modules)
- [PEP 632 — Deprecate distutils module](https://peps.python.org/pep-0632/) - checked 2026-12-30 (rationale and `setuptools`/`packaging` alternatives)
