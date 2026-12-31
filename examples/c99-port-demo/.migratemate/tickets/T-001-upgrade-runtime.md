# T-001: Upgrade runtime

- Status: `todo`
- Type: runtime
- Risk: high
- Pain category: stability
- Updated: 2026-12-31T05:28:00.408Z
- Recipes: c99-to-rust

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Actions

- Update the local runtime version.
- Update the runtime version in the manifest and lockfile.
- Update the Docker base image.
- Update the CI runtime version.
- Reinstall dependencies.
- Run tests and build.

## Validation

- `cargo test`
- `cargo build`

## Exit Criteria

- Targeted migration recipes completed without behavioral regression.
- Validation commands pass (cargo test).

## Rollback

Revert manifest, lockfile, Dockerfile, and CI runtime changes.

## Notes

- No session notes recorded yet.
