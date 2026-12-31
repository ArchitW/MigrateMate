# T-004: Final validation

- Status: `todo`
- Type: validation
- Risk: low
- Pain category: stability
- Updated: 2026-12-31T05:28:00.408Z

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Actions

- Run the full test suite.
- Run the build.
- Review migration checklist and known issues.

## Validation

- `cargo test`
- `cargo build`

## Exit Criteria

- All prior tickets are done or explicitly documented.
- Zero regressed code metrics remain.

## Rollback

Revert the migration branch if validation fails.

## Notes

- No session notes recorded yet.
