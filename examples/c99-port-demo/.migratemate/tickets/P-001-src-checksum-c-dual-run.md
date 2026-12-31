# P-001: Port src-checksum-c (dual-run)

- Status: `done`
- Type: architecture
- Risk: high
- Updated: 2026-12-31T05:28:00.703Z

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Actions

- Port unit `src-checksum-c` (dual-run) following `tickets/P-001-src-checksum-c-dual-run.md`.

## Validation

- `verify_equivalence(oracleId: "<oracle-id-for-src-checksum-c>")`

## Exit Criteria

- verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-checksum-c>` using frozen manifest normalizers.
- Zero unexplained diffs across representative inputs.

## Rollback

Switch back to the legacy `src-checksum-c` implementation.

## Notes

- [2026-12-31] (in_progress) Start dual-run parity check with demo-cli-file oracle.
- [2026-12-31] (done) Dual-run verified equivalent across all 4 zero-normalizer oracles.
