# P-005: Port `src-counter-c` — cutover

- **kind:** `port`
- **unit:** `src-counter-c`
- **boundary:** `ffi` (`contracts/src-counter-c.md`, draft/unverified)
- **phase:** `cutover`
- **oracle:** `<oracle-id-for-src-counter-c>`
- **baseline recipes:** `feature-flag-cutover`

> **Known limitation:** Port tickets (P-XXX) use per-ticket qualifying-oracle test-first gates, oracle exit-criteria checks, and phase ordering via update_ticket and verify_checkpoint; metric regressions are warnings during a port.

## Actions

1. Deploy the migrated unit turned off behind a reversible cutover switch.
2. Ramp traffic incrementally while monitoring errors, latency, and domain invariants.
3. Drill rollback (switch back to legacy path) once before reaching 100%.

## Exit Criteria (Oracle-Based)

- [ ] verify_equivalence remains `equivalent` for oracle `<oracle-id-for-src-counter-c>` on the cutover path.
- [ ] Rollback toggle restores legacy behavior cleanly without data loss.
