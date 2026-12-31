# P-004: Port `src-counter-c` — dual-run

- **kind:** `port`
- **unit:** `src-counter-c`
- **boundary:** `ffi` (`contracts/src-counter-c.md`, draft/unverified)
- **phase:** `dual-run`
- **oracle:** `<oracle-id-for-src-counter-c>`
- **baseline recipes:** `golden-master-approval-testing`, `branch-by-abstraction`, `dual-run-verification`

> **Known limitation:** Port tickets (P-XXX) use per-ticket qualifying-oracle test-first gates, oracle exit-criteria checks, and phase ordering via update_ticket and verify_checkpoint; metric regressions are warnings during a port.

## Actions

1. Capture baseline behavior manually via capture_golden_master (oracle id: `<oracle-id-for-src-counter-c>`; requires user confirmation).
2. Introduce the draft boundary interface and implement the target slice alongside the legacy implementation.
3. Run source validation (SUPPLY: source test command (profile hints: CTest, Unity, CMocka, Check)) and target validation (SUPPLY: target rust build/test command) side by side on identical inputs.

## Exit Criteria (Oracle-Based)

- [ ] verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-counter-c>` using frozen manifest normalizers.
- [ ] Zero unexplained diffs across representative inputs.
