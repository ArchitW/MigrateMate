---
id: pydantic-1-to-2
title: Migrate Pydantic v1 to Pydantic v2
description: Upgrade Pydantic v1 models, validators, and config classes to Pydantic v2 using bump-pydantic and compatibility checks.
ecosystem: python
category: library
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - python
  - pydantic
  - validation
  - upgrade
source:
  name: pydantic
  versionRange: "1.x"
target:
  name: pydantic
  versionRange: "2.x"
applicability:
  files:
    - pyproject.toml
    - requirements.txt
  packageDependencies:
    - pydantic
  indicators:
    - "from pydantic import"
    - "BaseModel"
    - "@validator("
validation:
  commands:
    - python3 -m pytest
rollback:
  strategy: Revert the Pydantic v2 pin and model-migration commits back to Pydantic v1.x.
relatedRecipes:
  - python-3-10-to-3-13
  - flask-1-to-3
---

# Migrate Pydantic v1 to Pydantic v2

## Summary

Pydantic v2 rewrites core validation in Rust (`pydantic-core`) and renames
core model methods/decorators (`@validator` → `@field_validator`,
`class Config` → `model_config = ConfigDict(...)`, `.dict()` → `.model_dump()`,
`.json()` → `.model_dump_json()`, `.parse_obj()` → `.model_validate()`).

## When to Use

- `requirements.txt` or `pyproject.toml` pins `pydantic` `1.x`.

## Pre-checks

- Confirm baseline tests pass and pin serialization/validation outputs (`T-001`).
- Audit dependent packages (FastAPI, SQLModel, LangChain, etc.) for Pydantic v2 compatibility.

## Risks

- Stricter coercion/validation defaults can reject previously accepted loose inputs.
- Custom `@root_validator` and `__get_validators__` hooks require careful manual conversion.

## Migration Steps

1. Pin baseline tests covering validation errors, defaults, aliases, and JSON serialization.
   - Validation: `python3 -m pytest` passes on Pydantic v1.
   - Exit criteria: Validation and JSON output behavior is pinned.
2. Upgrade to `pydantic>=2` (optionally using `pydantic.v1` compatibility imports temporarily for isolated modules) and update decorators, `ConfigDict`, and `.dict()`/`.parse_obj()` calls.
   - Validation: `python3 -m pytest` exits `0`.
   - Exit criteria: Zero Pydantic v1 deprecation warnings remain in migrated modules.
3. Replace any temporary `pydantic.v1` imports with native v2 models and verify staging payloads.
   - Validation: `rg "pydantic\\.v1"` returns zero matches; tests pass.
   - Exit criteria: Pure Pydantic v2 across the repo.

## Validation

- Run `python3 -m pytest` and confirm validation error shapes and JSON outputs match baseline.

## Rollback

Revert the Pydantic v2 upgrade and model-conversion commits back to `pydantic<2`.

## Research

- [Pydantic v2 Migration Guide](https://docs.pydantic.dev/latest/migration/) - checked 2026-12-30 (official v1→v2 API mapping and `pydantic.v1` bridge)
