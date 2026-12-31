# Migration Tasks for textstats-rust

Progress: 2/16 completed
Last updated: 2026-12-31T05:28:01.106Z

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Tasks

- [ ] **T-001** Upgrade runtime (`todo`, risk: high) — [ticket](tickets/T-001-upgrade-runtime.md)
  - Recipes: c99-to-rust
  - Validation: `cargo test && cargo build`
- [ ] **T-002** Upgrade build tools (`todo`, risk: medium) — [ticket](tickets/T-002-upgrade-build-tools.md)
  - Recipes: autotools-make-to-cmake
  - Validation: `cargo test && cargo build`
- [ ] **T-003** Post-migration shim and artifact cleanup (`todo`, risk: low) — [ticket](tickets/T-003-post-migration-shim-and-artifact-cleanup.md)
  - Validation: `cargo test`
- [ ] **T-004** Final validation (`todo`, risk: low) — [ticket](tickets/T-004-final-validation.md)
  - Validation: `cargo test && cargo build`
- [x] **P-001** Port src-checksum-c (dual-run) (`done`, risk: high) — [ticket](tickets/P-001-src-checksum-c-dual-run.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-checksum-c>")`
- [x] **P-002** Port src-checksum-c (cutover) (`done`, risk: high) — [ticket](tickets/P-002-src-checksum-c-cutover.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-checksum-c>")`
- [ ] **P-003** Port src-checksum-c (decommission) (`todo`, risk: high) — [ticket](tickets/P-003-src-checksum-c-decommission.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-checksum-c>")`
- [ ] **P-004** Port src-counter-c (dual-run) (`todo`, risk: high) — [ticket](tickets/P-004-src-counter-c-dual-run.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-counter-c>")`
- [ ] **P-005** Port src-counter-c (cutover) (`todo`, risk: high) — [ticket](tickets/P-005-src-counter-c-cutover.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-counter-c>")`
- [ ] **P-006** Port src-counter-c (decommission) (`todo`, risk: high) — [ticket](tickets/P-006-src-counter-c-decommission.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-counter-c>")`
- [ ] **P-007** Port src-main-c (dual-run) (`todo`, risk: high) — [ticket](tickets/P-007-src-main-c-dual-run.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-main-c>")`
- [ ] **P-008** Port src-main-c (cutover) (`todo`, risk: high) — [ticket](tickets/P-008-src-main-c-cutover.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-main-c>")`
- [ ] **P-009** Port src-main-c (decommission) (`todo`, risk: high) — [ticket](tickets/P-009-src-main-c-decommission.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-main-c>")`
- [ ] **P-010** Port src-stats-h (dual-run) (`todo`, risk: high) — [ticket](tickets/P-010-src-stats-h-dual-run.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-stats-h>")`
- [ ] **P-011** Port src-stats-h (cutover) (`todo`, risk: high) — [ticket](tickets/P-011-src-stats-h-cutover.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-stats-h>")`
- [ ] **P-012** Port src-stats-h (decommission) (`todo`, risk: high) — [ticket](tickets/P-012-src-stats-h-decommission.md)
  - Validation: `verify_equivalence(oracleId: "<oracle-id-for-src-stats-h>")`
