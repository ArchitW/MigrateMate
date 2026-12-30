---
id: python-2-to-3
title: Port Python 2.7 to Python 3.13
description: Port a legacy Python 2.7 codebase to Python 3.13 using characterization tests, a dual-compatible tox phase, cutover, and a separate modernization pass.
ecosystem: python
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: python
  cycle: "3.13"
tags:
  - python
  - runtime
  - python2
  - python3
  - upgrade
source:
  name: python
  versionRange: "2.7"
target:
  name: python
  versionRange: "3.13"
applicability:
  files:
    - requirements.txt
    - pyproject.toml
    - setup.py
    - Pipfile
  indicators:
    - "python_requires"
    - "from __future__ import"
    - "six"
validation:
  commands:
    - python3 -m pytest
rollback:
  strategy: Revert the cutover or modernization commit and restore the Python 2.7 environment while keeping dual-compatible characterization tests.
relatedRecipes:
  - python-3-10-to-3-13
  - django-2-2-to-5-2
---

# Port Python 2.7 to Python 3.13

> **Urgency & Critical Tooling Constraint:** Python 2.7 reached end of life (EOL) on 2020-01-01. Python 3.13 is supported through 2029-10-31 (Python 3.14 through 2030-10-31; Python 3.15 released 2026-10-09 through 2031-10-31).
> **`2to3` constraint:** Python 3.13 removed `lib2to3` and the `2to3` CLI (PEP 594). Any `2to3`-based step must run on **Python `<= 3.12`**. Prefer `futurize`, `six`, `pyupgrade`, and `ruff` where they cover the same change.
> **Django interlock:** If this repository uses Django, read [`django-2-2-to-5-2`](../frameworks/django-2-2-to-5-2.md) and confirm Python↔Django version compatibility at every phase.

## Summary

Porting Python 2.7 directly to Python 3.13 in one commit hides encoding and
division bugs. This recipe uses four separated phases: **(A)** stabilize on
Python 2.7 with characterization tests (`T-001`), **(B)** dual-compatible code
passing under both Python 2.7 and Python 3 via `tox`, **(C)** cut over to
Python 3.13 and drop 2.7 + `six`, and **(D)** a **separate** modernization pass
with `pyupgrade` / `ruff` (Two-Hats discipline: never mix porting and
modernization in one diff).

## When to Use

- Repository still runs Python `2.7` (`setup.py`, `requirements.txt`, `Dockerfile`, or CI configs).
- Code uses Python 2 syntax (`print` statements, `except E, e:`, `unicode`, `xrange`, `.iteritems()`).
- A Django 1.x/2.x app must leave Python 2.7 before running [`django-2-2-to-5-2`](../frameworks/django-2-2-to-5-2.md).

## Pre-checks

- Audit every third-party dependency for Python 3.13 support and wheel availability.
- Inventory I/O boundaries (files, sockets, HTTP, database drivers, subprocesses) where `str`/`bytes` vs `unicode` conversions occur.
- Use `suggest_seams` to isolate side-effectful code before adding characterization tests.
- Check whether `2to3` is referenced anywhere in build/CI scripts (it was removed in Python 3.13).
- Create a migration branch and tag the current Python 2.7 baseline.

## Risks (Headline Hazards)

- **`str`/`bytes` vs `unicode` (dominant risk):** Python 3 separates text (`str`) and binary data (`bytes`). Mixing them raises `TypeError` or corrupts encoding silently if boundaries are wrong.
- **Integer division:** `/` performs true (float) division in Python 3 instead of floor division (`//`).
- **Dict views and removed methods:** `dict.keys()`, `.values()`, and `.items()` return views instead of lists; `.iteritems()`, `.iterkeys()`, and `.itervalues()` are removed.
- **`print` statement:** `print` is a function in Python 3 (`from __future__ import print_function`).
- **Exception syntax:** `except Exception, err:` becomes `except Exception as err:`.
- **Implicit relative imports:** removed in Python 3; use explicit relative (`.module`) or absolute imports.
- **Lazy builtins:** `map()`, `filter()`, and `range()` return iterators/range objects instead of lists (`xrange()` removed).
- **Metaclass syntax:** `__metaclass__ = Meta` becomes `class Foo(metaclass=Meta):` (or `six.with_metaclass` during Phase B).
- **`sort(cmp=...)` removed:** replace `cmp=` callbacks with `key=` (or `functools.cmp_to_key`).
- **Python 3.12 / 3.13 removals:** `distutils`/`imp` removed in 3.12; `lib2to3`/`2to3` and PEP 594 dead-battery modules removed in 3.13 (see [`python-3-10-to-3-13`](python-3-10-to-3-13.md)).

## Migration Steps

### Phase A: Stabilize on Python 2.7 + Characterization Tests (`T-001`)

1. Pin the latest Python 2.7 release on a clean branch and tag the baseline.
   - Validation: `python --version` reports `2.7.x`; `git status` is clean.
   - Exit criteria: Rollback point is recorded.
2. Add characterization tests capturing current I/O behavior — especially text/bytes boundaries, encoding errors, division results, and sorting. Use `suggest_seams` to break hard dependencies.
   - Validation: Existing test command passes on Python 2.7.
   - Exit criteria: Key I/O and encoding behaviors are pinned by tests (`T-001`).

### Phase B: Dual-Compatible Code (`2.7` + `3.x`)

3. Enable future imports (`absolute_import`, `division`, `print_function`, `unicode_literals` where appropriate) and apply `futurize` (stage 1 then stage 2) or `six` incrementally.
   - Validation: Run `python2.7 -3` to surface Python 3 warnings, and fix flagged call sites module by module.
   - Exit criteria: Zero unhandled `-3` syntax/stdlib warnings in migrated modules.
4. Run the test suite under **both** Python 2.7 and Python 3 (use `<= 3.12` during bridging if `2to3` is still needed, then target `3.13`) via `tox`, including `python -bb` on Python 3 to catch accidental `bytes`/`str` comparisons.
   - Validation: `tox` reports green environments for both Python 2.7 and Python 3; `python3 -bb -m pytest` passes.
   - Exit criteria: Full test suite passes on both interpreters with zero `-bb` errors.

### Phase C: Cut Over to Python 3.13

5. Move CI, Docker, and local environments to Python 3.13, drop Python 2.7 classifiers/environments, and remove the `six` / `future` compatibility shims.
   - Validation: `python3 --version` reports `3.13.x`; `python3 -bb -m pytest` passes; dependency check confirms `six` is removed if unused elsewhere.
   - Exit criteria: Production/staging runs solely on Python 3.13 with all tests green.

### Phase D: Separate Modernization Pass (Two-Hats)

6. In a **separate PR/commit** after cutover is stable, run `pyupgrade` and `ruff` (`UP` rules) to modernize syntax (f-strings, `super()`, type annotations, native collections). Do not mix with Phase C.
   - Validation: `ruff check .` and `python3 -m pytest` exit `0`.
   - Exit criteria: Modern Python 3.13 idioms adopted with zero behavior regressions.

## Validation

- Confirm `python3 --version` reports `3.13.x`.
- Confirm `python3 -bb -m pytest` passes (no silent `bytes`/`str` comparison bugs).
- Confirm `ruff check .` passes after Phase D.
- Confirm no `2to3` invocations remain in scripts or CI.

## Rollback

Revert the failing phase commit (Phase D modernization, Phase C cutover, or an
individual Phase B module commit). Because Phase B maintains dual compatibility,
you can fall back to Python 2.7 without losing characterization tests.

## Research

- [Python Porting How-To (2→3)](https://docs.python.org/3/howto/pyporting.html) - checked 2026-12-30 (official Python 2→3 porting workflow, `__future__`, and boundary guidance)
- [Python Release Versions (Devguide)](https://devguide.python.org/versions/) - checked 2026-12-30 (Python 2.7 EOL and 3.13–3.15 support status)
- [endoflife.date — Python](https://endoflife.date/python) - checked 2026-12-30 (Python 2.7 EOL `2020-01-01`, 3.10 EOL `2026-10-01`, 3.13 EOL `2029-10-31`, 3.14 EOL `2030-10-31`, 3.15 EOL `2031-10-31`)
- [What's New in Python 3.12 (PEP 632)](https://docs.python.org/3/whatsnew/3.12.html) - checked 2026-12-30 (`distutils` and `imp` removals)
- [What's New in Python 3.13 (PEP 594)](https://docs.python.org/3/whatsnew/3.13.html) - checked 2026-12-30 (`lib2to3`/`2to3` and dead-battery module removals)
- [python-future Documentation](https://python-future.org/) - checked 2026-12-30 (`futurize` stage1/stage2 tooling)
- [six Documentation](https://six.readthedocs.io/) - checked 2026-12-30 (Python 2 and 3 compatibility layer)
- [tox Documentation](https://tox.wiki/) - checked 2026-12-30 (multi-interpreter test matrix)
- [pyupgrade Repository](https://github.com/asottile/pyupgrade) - checked 2026-12-30 (post-cutover syntax modernization)
- [Ruff Rules Documentation](https://docs.astral.sh/ruff/rules/) - checked 2026-12-30 (`UP` pyupgrade rules)
