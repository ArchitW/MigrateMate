# T-002: Upgrade build tools

- Status: `todo`
- Type: build-tools
- Risk: medium
- Pain category: debt
- Updated: 2026-12-31T05:28:00.408Z
- Recipes: autotools-make-to-cmake

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Actions

- Update build tool dependencies.
- Update configuration files.
- Run the production build and tests.

## Validation

- `cargo test`
- `cargo build`

## Exit Criteria

- Targeted migration recipes completed without behavioral regression.
- Validation commands pass (cargo test).

## Rollback

Revert build tool dependency and configuration changes.

## Notes

- No session notes recorded yet.
