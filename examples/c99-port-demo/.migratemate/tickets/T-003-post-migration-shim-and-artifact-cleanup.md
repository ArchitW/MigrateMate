# T-003: Post-migration shim and artifact cleanup

- Status: `todo`
- Type: shim-cleanup
- Risk: low
- Pain category: debt
- Updated: 2026-12-31T05:28:00.408Z

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Actions

- Remove temporary compatibility shims, feature flags, and legacy wrapper entrypoints.
- Delete or quarantine dead backup files and redundant vendor directories.
- Verify no live callers reference removed legacy modules.

## Validation

- `cargo test`

## Exit Criteria

- Temporary shims and orphaned webroot clutter reach 0.
- Validation checks pass (cargo test).

## Rollback

Restore quarantined shim or archive from version control if a caller still depends on it.

## Notes

- No session notes recorded yet.
