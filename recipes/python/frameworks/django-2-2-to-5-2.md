---
id: django-2-2-to-5-2
title: Upgrade Django 2.2 LTS to Django 5.2 LTS
description: Upgrade a Django 2.2 LTS application step by step across LTS lines (2.2→3.2→4.2→5.2) with deprecation clearing before each bump.
ecosystem: python
category: framework
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - django
  - python
  - framework
  - lts
  - upgrade
source:
  name: django
  versionRange: "2.2"
target:
  name: django
  versionRange: "5.2"
applicability:
  files:
    - manage.py
    - requirements.txt
    - pyproject.toml
  packageDependencies:
    - django
    - Django
  indicators:
    - "django"
    - "DJANGO_SETTINGS_MODULE"
validation:
  commands:
    - python3 -Wall manage.py test
    - python3 manage.py check
    - python3 manage.py makemigrations --check --dry-run
rollback:
  strategy: Revert the failing LTS hop commit, restore pinned dependency versions, and roll back any applied database migrations.
relatedRecipes:
  - python-2-to-3
  - python-3-10-to-3-13
---

# Upgrade Django 2.2 LTS to Django 5.2 LTS

> **Urgency & Python Interlock:** Django `2.2` LTS reached EOL on `2022-04-11`, `3.2` LTS on `2024-04-01`, and `4.2` LTS on `2026-04-07`. Django `5.2` LTS is supported through **`2028-04-30`** (non-LTS `6.0` EOL `2027-04-30` and `6.1` EOL `2027-12-31` also exist).
> **Python compatibility:** Every Django hop must run on a co-compatible Python version. Check the official [Django FAQ Python version table](https://docs.djangoproject.com/en/5.2/faq/install/) before every phase, and pair with [`python-2-to-3`](../runtime/python-2-to-3.md) or [`python-3-10-to-3-13`](../runtime/python-3-10-to-3-13.md) as needed.

## Summary

This recipe upgrades Django from `2.2` LTS to `5.2` LTS across three LTS hops:
`2.2→3.2`, `3.2→4.2`, and `4.2→5.2`. In **every** phase, clear
`RemovedInDjangoXXWarning` deprecations **first** (in a separate commit using
`python -Wall manage.py test`), then bump Django.

## When to Use

- `requirements.txt` or `pyproject.toml` pins Django `2.2` (or `3.2` / `4.2`) LTS.
- The project has a `manage.py` test suite and database migrations.

## Pre-checks

- Audit third-party Django apps/packages for compatibility with each target LTS release.
- Check the official [Django FAQ](https://docs.djangoproject.com/en/5.2/faq/install/) to confirm your Python interpreter supports both source and target Django versions.
- Capture a baseline `python -Wall manage.py test`, `python manage.py check`, and `python manage.py makemigrations --check --dry-run`.
- Back up the database before testing schema migrations (especially `DEFAULT_AUTO_FIELD` and `index_together`).
- Create a migration branch and tag the current Django 2.2 baseline.

## Risks

- **2.2 → 3.2 (includes 3.0 changes):** `django.utils.six` and `render_to_response()` were removed in Django 3.0; `DEFAULT_AUTO_FIELD` (`BigAutoField`) warnings were introduced in Django 3.2.
- **3.2 → 4.2 (includes 4.0 changes):** `django.conf.urls.url()` was removed in Django 4.0 (use `path()` or `re_path()`); `CSRF_TRUSTED_ORIGINS` requires explicit URL schemes (`http://` / `https://`); `pytz` was replaced in favor of `zoneinfo`.
- **4.2 → 5.2 (includes 5.0/5.1 changes):** `USE_TZ` defaults to `True` in Django 5.0 (set `USE_TZ = False` explicitly only if migrating legacy naive datetimes later); `django.utils.timezone.utc` was removed in 5.0 (use `datetime.timezone.utc`); default form rendering switched to `as_div` in 5.0; `index_together` was deprecated in 4.2 and removed in 5.1 (replace with `Meta.indexes`).
- Third-party Django apps often lag behind LTS releases and can block bumps.

## Migration Steps

### Phase 1: Django 2.2 LTS → 3.2 LTS

1. **Clear deprecations first (separate commit):** Run `python -Wall manage.py test`, verify Python compatibility via the Django FAQ, and replace `django.utils.six` (use standalone `six` or remove) and `render_to_response()` (use `render(request, ...)`). Optionally run `django-upgrade --target-version 3.2` on a clean diff and review changes.
   - Validation: `python -Wall manage.py test` shows no `RemovedInDjango30Warning` / `RemovedInDjango31Warning` / `RemovedInDjango32Warning` from project code.
   - Exit criteria: Deprecations cleared before bumping Django.
2. **Bump to Django 3.2 LTS (separate commit):** Upgrade Django and compatible third-party apps to `3.2.x`, set `DEFAULT_AUTO_FIELD` explicitly (`AutoField` to keep existing IDs or plan `BigAutoField` migration), and run checks.
   - Validation: `python manage.py check`, `python manage.py makemigrations --check --dry-run`, and `python -Wall manage.py test` all exit `0`.
   - Exit criteria: All tests and migration checks pass on Django 3.2 LTS.
3. **Rollback:** Revert the Phase 1 bump commit and restore Django `2.2` dependencies (and DB backup if migrations ran).

### Phase 2: Django 3.2 LTS → 4.2 LTS

1. **Clear deprecations first (separate commit):** Check Python compatibility via the Django FAQ and audit third-party apps. Replace `url()` with `path()` / `re_path()`, add URL schemes (`https://` / `http://`) to `CSRF_TRUSTED_ORIGINS`, and run `django-upgrade --target-version 4.2` to assist mechanical rewrites.
   - Validation: `python -Wall manage.py test` shows no `RemovedInDjango40Warning` / `RemovedInDjango41Warning` / `RemovedInDjango42Warning` from project code.
   - Exit criteria: Deprecations cleared before bumping Django.
2. **Bump to Django 4.2 LTS (separate commit):** Upgrade Django and third-party apps to `4.2.x` and run checks.
   - Validation: `python manage.py check`, `python manage.py makemigrations --check --dry-run`, and `python -Wall manage.py test` all exit `0`.
   - Exit criteria: All tests and migration checks pass on Django 4.2 LTS.
3. **Rollback:** Revert the Phase 2 bump commit and restore Django `3.2` dependencies.

### Phase 3: Django 4.2 LTS → 5.2 LTS

1. **Clear deprecations first (separate commit):** Check Python compatibility via the Django FAQ (pair with [`python-3-10-to-3-13`](../runtime/python-3-10-to-3-13.md) if still on Python 3.10). Replace `django.utils.timezone.utc` with `datetime.timezone.utc` (including old migrations), replace `Meta.index_together` with `Meta.indexes` (`models.Index`), confirm `USE_TZ` explicitly, and verify form templates for `as_div` default rendering. Optionally run `django-upgrade --target-version 5.2` and review the diff.
   - Validation: `python -Wall manage.py test` shows no `RemovedInDjango50Warning` / `RemovedInDjango51Warning` / `RemovedInDjango52Warning` from project code.
   - Exit criteria: Deprecations cleared before bumping Django.
2. **Bump to Django 5.2 LTS (separate commit):** Upgrade Django and third-party apps to `5.2.x`, generate/verify migrations if `index_together` changed, and run full checks plus staging smoke tests.
   - Validation: `python manage.py check`, `python manage.py makemigrations --check --dry-run`, and `python -Wall manage.py test` all exit `0`.
   - Exit criteria: All tests, checks, and staging smoke tests pass on Django 5.2 LTS.
3. **Rollback:** Revert the Phase 3 bump commit and restore Django `4.2` dependencies (and DB backup if migrations ran).

## Validation

- Run `python3 -Wall manage.py test` and verify zero failures or unresolved deprecation warnings.
- Run `python3 manage.py check`.
- Run `python3 manage.py makemigrations --check --dry-run`.
- Verify CSRF-protected form submissions (`CSRF_TRUSTED_ORIGINS`) and form HTML layout (`as_div`) in staging.

## Rollback

Keep deprecation-fix commits separate from Django version-bump commits. To roll
back any hop, revert the version-bump commit, restore pinned requirements, and
reverse or restore the database backup if schema migrations ran.

## Research

- [endoflife.date — Django](https://endoflife.date/django) - checked 2026-12-30 (2.2 EOL `2022-04-11`, 3.2 EOL `2024-04-01`, 4.2 EOL `2026-04-07`, 5.2 LTS EOL `2028-04-30`, 6.0 EOL `2027-04-30`, 6.1 EOL `2027-12-31`)
- [Django FAQ — Supported Python Versions](https://docs.djangoproject.com/en/5.2/faq/install/) - checked 2026-12-30 (official Python↔Django compatibility table)
- [Django 3.0 Release Notes](https://docs.djangoproject.com/en/5.2/releases/3.0/) - checked 2026-12-30 (`django.utils.six` and `render_to_response()` removals)
- [Django 3.2 Release Notes](https://docs.djangoproject.com/en/5.2/releases/3.2/) - checked 2026-12-30 (`DEFAULT_AUTO_FIELD` / `BigAutoField`)
- [Django 4.0 Release Notes](https://docs.djangoproject.com/en/5.2/releases/4.0/) - checked 2026-12-30 (`url()` removal, `CSRF_TRUSTED_ORIGINS` schemes, `zoneinfo`)
- [Django 4.2 Release Notes](https://docs.djangoproject.com/en/5.2/releases/4.2/) - checked 2026-12-30 (`index_together` deprecation)
- [Django 5.0 Release Notes](https://docs.djangoproject.com/en/5.2/releases/5.0/) - checked 2026-12-30 (`USE_TZ = True` default, `timezone.utc` removal, `as_div` default form rendering)
- [Django 5.2 Release Notes](https://docs.djangoproject.com/en/5.2/releases/5.2/) - checked 2026-12-30 (current LTS release target)
- [django-upgrade Repository](https://github.com/adamchainz/django-upgrade) - checked 2026-12-30 (`django-upgrade --target-version` assist tool)
