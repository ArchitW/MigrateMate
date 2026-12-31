# P-002: Port src-checksum-c (cutover)

- Status: `done`
- Type: architecture
- Risk: high
- Updated: 2026-12-31T05:28:01.106Z

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Actions

- Port unit `src-checksum-c` (cutover) following `tickets/P-002-src-checksum-c-cutover.md`.

## Validation

- `verify_equivalence(oracleId: "<oracle-id-for-src-checksum-c>")`

## Exit Criteria

- verify_equivalence remains `equivalent` for oracle `<oracle-id-for-src-checksum-c>` on the cutover path.
- Rollback toggle restores legacy behavior cleanly without data loss.

## Rollback

Switch back to the legacy `src-checksum-c` implementation.

## Notes

- [2026-12-31] (in_progress) Switch boundary harness to Rust release binary.
- [2026-12-31] (done) Cutover verified equivalent; decommission P-003 intentionally left todo.
