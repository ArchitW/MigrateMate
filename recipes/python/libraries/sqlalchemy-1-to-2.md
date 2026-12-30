---
id: sqlalchemy-1-to-2
title: Migrate SQLAlchemy 1.4 to SQLAlchemy 2.0
description: Upgrade SQLAlchemy 1.x applications to SQLAlchemy 2.0 style using 1.4 future mode, deprecation warnings, and typed ORM mappings.
ecosystem: python
category: library
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - python
  - sqlalchemy
  - orm
  - database
  - upgrade
source:
  name: sqlalchemy
  versionRange: "1.x"
target:
  name: sqlalchemy
  versionRange: "2.0"
applicability:
  files:
    - requirements.txt
    - pyproject.toml
    - setup.py
  packageDependencies:
    - sqlalchemy
    - SQLAlchemy
  indicators:
    - "sqlalchemy"
    - "declarative_base"
    - "session.query("
validation:
  commands:
    - python3 -m pytest
rollback:
  strategy: Revert SQLAlchemy 2.0 pin and query-conversion commits while keeping SQLAlchemy 1.4 future-mode compatibility fixes.
relatedRecipes:
  - python-3-10-to-3-13
  - branch-by-abstraction
---

# Migrate SQLAlchemy 1.4 to SQLAlchemy 2.0

## Summary

SQLAlchemy 2.0 removes legacy `1.x` execution patterns (implicit autocommit,
raw SQL strings without `text()`, `Engine.execute()`). The official upgrade
path bridges through **SQLAlchemy `1.4` with `future=True` and
`SQLALCHEMY_WARN_20=1`** so you can clear every breaking change before bumping
to `2.0`.

## When to Use

- `requirements.txt` or `pyproject.toml` pins SQLAlchemy `1.3` or `1.4`.
- Code uses `engine.execute()`, raw string SQL, `declarative_base()`, or `session.query()`.

## Pre-checks

- Upgrade to the latest SQLAlchemy `1.4.x` release first (if on `<= 1.3`).
- Pin baseline characterization tests against representative queries, transactions, and rollbacks.
- Confirm Python compatibility (pair with `python-3-10-to-3-13` if on EOL Python).
- Create a migration branch and baseline tag.

## Risks

- Passing plain SQL strings to `execute("SELECT ...")` raises `ObjectNotExecutableError` in 2.0; wrap literal SQL in `sqlalchemy.text()`.
- `Engine.execute()` and `Connectable.execute()` are removed; use `with engine.connect() as conn:` or `with engine.begin() as conn:`.
- Implicit autocommit is gone; writes require explicit `commit()` or `engine.begin()` / `session.begin()` blocks.
- Legacy `Session.query()` remains available in 2.0 but `select()` is the standard 2.0 style.

## Migration Steps

1. Pin SQLAlchemy `1.4.x` and run tests with `SQLALCHEMY_WARN_20=1` enabled to surface all 2.0 deprecation warnings.
   - Validation: `SQLALCHEMY_WARN_20=1 python3 -m pytest` captures warnings.
   - Exit criteria: Complete inventory of `RemovedIn20Warning` sites recorded.
2. Enable `future=True` on `create_engine()` and `sessionmaker()` in a separate compatibility commit.
   - Validation: `python3 -m pytest` passes with `future=True`.
   - Exit criteria: Transactions commit explicitly and no implicit autocommit remains.
3. Wrap raw SQL strings with `text(...)`, replace `engine.execute(...)` with `with engine.connect()/begin() as conn:`, and replace removed `ResultProxy` / `Row` dict idioms.
   - Validation: `SQLALCHEMY_WARN_20=1 python3 -m pytest` shows zero `RemovedIn20Warning` errors from app code.
   - Exit criteria: All 2.0-blocking deprecations are resolved on `1.4`.
4. Bump SQLAlchemy to `2.0.x` in a separate commit and run the full test suite plus staging smoke tests.
   - Validation: `python3 -m pytest` exits `0` on SQLAlchemy `2.0.x`.
   - Exit criteria: App runs cleanly on SQLAlchemy 2.0 with zero warnings.
5. Optionally convert `session.query()` and `declarative_base()` to `select()` and `DeclarativeBase` / `Mapped` in a separate modernization PR.

## Validation

- Run `python3 -m pytest` on SQLAlchemy `2.0.x`.
- Confirm zero `RemovedIn20Warning` warnings remain before cutting over.
- Smoke-test write transactions to confirm explicit commits persist and rollbacks revert cleanly.

## Rollback

Revert the SQLAlchemy `2.0` bump commit back to `1.4.x`. Keep the `text()` and
explicit transaction fixes in place because they run cleanly on `1.4`.

## Research

- [SQLAlchemy 2.0 Migration Guide](https://docs.sqlalchemy.org/en/20/changelog/migration_20.html) - checked 2026-12-30 (official 1.4→2.0 migration workflow, `SQLALCHEMY_WARN_20`, and `future=True`)
