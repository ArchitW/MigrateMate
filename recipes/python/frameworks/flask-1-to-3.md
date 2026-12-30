---
id: flask-1-to-3
title: Upgrade Flask 1.x / 2.x to Flask 3.x
description: Upgrade legacy Flask applications to Flask 3.x by clearing Werkzeug/Flask 2 deprecations and updating removed hooks and CLI flags.
ecosystem: python
category: framework
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - python
  - flask
  - framework
  - upgrade
source:
  name: flask
  versionRange: "<3.0"
target:
  name: flask
  versionRange: "3.x"
applicability:
  files:
    - requirements.txt
    - pyproject.toml
  packageDependencies:
    - flask
    - Flask
  indicators:
    - "from flask import"
    - "before_first_request"
validation:
  commands:
    - python3 -m pytest
rollback:
  strategy: Revert Flask/Werkzeug dependency bumps and removed-hook replacements back to Flask 2.x/1.x.
relatedRecipes:
  - python-3-10-to-3-13
  - pydantic-1-to-2
---

# Upgrade Flask 1.x / 2.x to Flask 3.x

## Summary

Flask 3 removes long-deprecated hooks and helpers (`@app.before_first_request`,
`flask.escape`, `flask.Markup`, `flask.json.JSONEncoder`, `FLASK_ENV`).
Upgrade through Flask `2.3` first with `-W default` to clear warnings cleanly,
then bump to Flask `3.x`.

## When to Use

- `requirements.txt` or `pyproject.toml` pins Flask `1.x` or `2.x`.

## Pre-checks

- Confirm baseline tests pass and check Flask extensions (Flask-Login, Flask-SQLAlchemy, Flask-Migrate, Flask-WTF) for Flask 3 / Werkzeug 3 compatibility.
- Confirm Python runtime is supported (pair with `python-3-10-to-3-13`).

## Risks

- `@app.before_first_request` was removed in Flask `2.3`; move startup initialization into the app factory or CLI setup.
- `Markup` and `escape` must be imported from `markupsafe`, not `flask`.
- `FLASK_ENV` was replaced by `FLASK_DEBUG`.
- Werkzeug `3.x` breaks older Flask extensions pinned to Werkzeug `2.x`.

## Migration Steps

1. Upgrade to Flask `2.3.x`, run tests with `python3 -W default -m pytest`, and fix every Flask/Werkzeug deprecation warning (`before_first_request`, `markupsafe`, `JSONProvider`, `FLASK_DEBUG`).
   - Validation: Zero Flask/Werkzeug deprecation warnings from project code on `2.3.x`.
   - Exit criteria: Codebase is ready for Flask `3.x`.
2. Upgrade `flask` and compatible extensions to `3.x` in a separate commit.
   - Validation: `python3 -m pytest` exits `0`.
   - Exit criteria: Routes, auth, sessions, and templates pass smoke tests on Flask `3.x`.

## Validation

- Run `python3 -m pytest` and verify app startup, routes, error handlers, and JSON responses.

## Rollback

Revert the Flask `3.x` dependency bump commit back to the clean `2.3.x` baseline.

## Research

- [Flask Changes & Release Notes](https://flask.palletsprojects.com/en/stable/changes/) - checked 2026-12-30 (official Flask 2.x/3.x breaking changes and removals)
