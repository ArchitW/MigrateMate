# P-012: Port `src-stats-h` — decommission

- **kind:** `port`
- **unit:** `src-stats-h`
- **boundary:** `ffi` (`contracts/src-stats-h.md`, draft/unverified)
- **phase:** `decommission`
- **oracle:** `<oracle-id-for-src-stats-h>`
- **baseline recipes:** `strangler-fig-migration`

> **Known limitation:** Port tickets (P-XXX) use per-ticket qualifying-oracle test-first gates, oracle exit-criteria checks, and phase ordering via update_ticket and verify_checkpoint; metric regressions are warnings during a port.

## Actions

1. After soak completes at 100% traffic, remove the retired legacy files, bridge shims, and temporary flags in a dedicated cleanup commit.
2. Confirm final build passes (SUPPLY: target rust build/test command) with zero active references to retired code.

## Exit Criteria (Oracle-Based)

- [ ] verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-stats-h>` after legacy removal.
- [ ] Zero active callers reference the retired legacy unit.
