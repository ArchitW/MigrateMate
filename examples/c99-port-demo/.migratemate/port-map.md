# Port Map Plan

- **Repository:** `<REPO_ROOT>`
- **Source ecosystem:** `c`
- **Target ecosystem:** `rust`
- **Strategy:** `strangler-fig` (granularity: `module`)
- **Support tier:** **verified pair**
  - Verified stable port recipe with committed end-to-end evidence exists for "c" -> "rust".
- **Graph completeness:** complete

> **Known Limitation:** Port tickets (P-XXX) use per-ticket qualifying-oracle test-first gates, oracle exit-criteria checks, and phase ordering via update_ticket and verify_checkpoint; metric regressions are warnings during a port.

## Baseline Practice Chain

```text
golden-master-approval-testing -> branch-by-abstraction -> dual-run-verification -> feature-flag-cutover -> strangler-fig-migration
```

## Recommended Unit Order (Recommendation, Not a Mandate)

Ordering policy: leaf units (`fan-in = 0`) first, then ascending Git churn, ascending external fan-in, and lexical unit ID for determinism.

| Rank | Unit | Files | External Fan-In | Churn | Provisional | Grouping Reason | Contract |
| ---: | --- | --- | ---: | ---: | --- | --- | --- |
| 1 | `src-checksum-c` | `src/checksum.c` | 0 | 17 | no | Standalone file unit | `contracts/src-checksum-c.md` (draft) |
| 2 | `src-counter-c` | `src/counter.c` | 0 | 37 | no | Standalone file unit | `contracts/src-counter-c.md` (draft) |
| 3 | `src-main-c` | `src/main.c` | 0 | 66 | no | Standalone file unit | `contracts/src-main-c.md` (draft) |
| 4 | `src-stats-h` | `src/stats.h` | 3 | 20 | no | Standalone file unit | `contracts/src-stats-h.md` (draft) |

## Unit Details & Phases

### 1. `src-checksum-c`

- **Why this rank:** Rank 1: leaf unit (fan-in=0, churn=17) — establish boundary machinery on a low-risk surface first.
- **Evidence source:** dependency-graph, git-churn, build-files(Makefile)
- **Boundary contract:** `contracts/src-checksum-c.md` (`ffi`, **draft, unverified**)
- **Validation hints:**
  - SUPPLY: source test command (profile hints: CTest, Unity, CMocka, Check)
  - SUPPLY: target rust build/test command

#### Phase: `dual-run`
- **Baselines:** `golden-master-approval-testing`, `branch-by-abstraction`, `dual-run-verification`
- **Oracle placeholder:** `<oracle-id-for-src-checksum-c>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-checksum-c>` using frozen manifest normalizers.
  - Zero unexplained diffs across representative inputs.

#### Phase: `cutover`
- **Baselines:** `feature-flag-cutover`
- **Oracle placeholder:** `<oracle-id-for-src-checksum-c>`
- **Exit criteria:**
  - verify_equivalence remains `equivalent` for oracle `<oracle-id-for-src-checksum-c>` on the cutover path.
  - Rollback toggle restores legacy behavior cleanly without data loss.

#### Phase: `decommission`
- **Baselines:** `strangler-fig-migration`
- **Oracle placeholder:** `<oracle-id-for-src-checksum-c>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-checksum-c>` after legacy removal.
  - Zero active callers reference the retired legacy unit.

### 2. `src-counter-c`

- **Why this rank:** Rank 2: leaf unit (fan-in=0, churn=37) — establish boundary machinery on a low-risk surface first.
- **Evidence source:** dependency-graph, git-churn, build-files(Makefile)
- **Boundary contract:** `contracts/src-counter-c.md` (`ffi`, **draft, unverified**)
- **Validation hints:**
  - SUPPLY: source test command (profile hints: CTest, Unity, CMocka, Check)
  - SUPPLY: target rust build/test command

#### Phase: `dual-run`
- **Baselines:** `golden-master-approval-testing`, `branch-by-abstraction`, `dual-run-verification`
- **Oracle placeholder:** `<oracle-id-for-src-counter-c>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-counter-c>` using frozen manifest normalizers.
  - Zero unexplained diffs across representative inputs.

#### Phase: `cutover`
- **Baselines:** `feature-flag-cutover`
- **Oracle placeholder:** `<oracle-id-for-src-counter-c>`
- **Exit criteria:**
  - verify_equivalence remains `equivalent` for oracle `<oracle-id-for-src-counter-c>` on the cutover path.
  - Rollback toggle restores legacy behavior cleanly without data loss.

#### Phase: `decommission`
- **Baselines:** `strangler-fig-migration`
- **Oracle placeholder:** `<oracle-id-for-src-counter-c>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-counter-c>` after legacy removal.
  - Zero active callers reference the retired legacy unit.

### 3. `src-main-c`

- **Why this rank:** Rank 3: leaf unit (fan-in=0, churn=66) — establish boundary machinery on a low-risk surface first.
- **Evidence source:** dependency-graph, git-churn, build-files(Makefile)
- **Boundary contract:** `contracts/src-main-c.md` (`ffi`, **draft, unverified**)
- **Validation hints:**
  - SUPPLY: source test command (profile hints: CTest, Unity, CMocka, Check)
  - SUPPLY: target rust build/test command

#### Phase: `dual-run`
- **Baselines:** `golden-master-approval-testing`, `branch-by-abstraction`, `dual-run-verification`
- **Oracle placeholder:** `<oracle-id-for-src-main-c>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-main-c>` using frozen manifest normalizers.
  - Zero unexplained diffs across representative inputs.

#### Phase: `cutover`
- **Baselines:** `feature-flag-cutover`
- **Oracle placeholder:** `<oracle-id-for-src-main-c>`
- **Exit criteria:**
  - verify_equivalence remains `equivalent` for oracle `<oracle-id-for-src-main-c>` on the cutover path.
  - Rollback toggle restores legacy behavior cleanly without data loss.

#### Phase: `decommission`
- **Baselines:** `strangler-fig-migration`
- **Oracle placeholder:** `<oracle-id-for-src-main-c>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-main-c>` after legacy removal.
  - Zero active callers reference the retired legacy unit.

### 4. `src-stats-h`

- **Why this rank:** Rank 4: fan-in=3, churn=20 — port after lower fan-in units prove the boundary contract.
- **Evidence source:** dependency-graph, git-churn, build-files(Makefile)
- **Boundary contract:** `contracts/src-stats-h.md` (`ffi`, **draft, unverified**)
- **Validation hints:**
  - SUPPLY: source test command (profile hints: CTest, Unity, CMocka, Check)
  - SUPPLY: target rust build/test command

#### Phase: `dual-run`
- **Baselines:** `golden-master-approval-testing`, `branch-by-abstraction`, `dual-run-verification`
- **Oracle placeholder:** `<oracle-id-for-src-stats-h>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-stats-h>` using frozen manifest normalizers.
  - Zero unexplained diffs across representative inputs.

#### Phase: `cutover`
- **Baselines:** `feature-flag-cutover`
- **Oracle placeholder:** `<oracle-id-for-src-stats-h>`
- **Exit criteria:**
  - verify_equivalence remains `equivalent` for oracle `<oracle-id-for-src-stats-h>` on the cutover path.
  - Rollback toggle restores legacy behavior cleanly without data loss.

#### Phase: `decommission`
- **Baselines:** `strangler-fig-migration`
- **Oracle placeholder:** `<oracle-id-for-src-stats-h>`
- **Exit criteria:**
  - verify_equivalence returns `equivalent` for oracle `<oracle-id-for-src-stats-h>` after legacy removal.
  - Zero active callers reference the retired legacy unit.

## Port Tickets

- `P-001` (`kind: port`, unit: `src-checksum-c`, phase: `dual-run`) — `tickets/P-001-src-checksum-c-dual-run.md`
- `P-002` (`kind: port`, unit: `src-checksum-c`, phase: `cutover`) — `tickets/P-002-src-checksum-c-cutover.md`
- `P-003` (`kind: port`, unit: `src-checksum-c`, phase: `decommission`) — `tickets/P-003-src-checksum-c-decommission.md`
- `P-004` (`kind: port`, unit: `src-counter-c`, phase: `dual-run`) — `tickets/P-004-src-counter-c-dual-run.md`
- `P-005` (`kind: port`, unit: `src-counter-c`, phase: `cutover`) — `tickets/P-005-src-counter-c-cutover.md`
- `P-006` (`kind: port`, unit: `src-counter-c`, phase: `decommission`) — `tickets/P-006-src-counter-c-decommission.md`
- `P-007` (`kind: port`, unit: `src-main-c`, phase: `dual-run`) — `tickets/P-007-src-main-c-dual-run.md`
- `P-008` (`kind: port`, unit: `src-main-c`, phase: `cutover`) — `tickets/P-008-src-main-c-cutover.md`
- `P-009` (`kind: port`, unit: `src-main-c`, phase: `decommission`) — `tickets/P-009-src-main-c-decommission.md`
- `P-010` (`kind: port`, unit: `src-stats-h`, phase: `dual-run`) — `tickets/P-010-src-stats-h-dual-run.md`
- `P-011` (`kind: port`, unit: `src-stats-h`, phase: `cutover`) — `tickets/P-011-src-stats-h-cutover.md`
- `P-012` (`kind: port`, unit: `src-stats-h`, phase: `decommission`) — `tickets/P-012-src-stats-h-decommission.md`

## Known Limitations

- Port tickets (P-XXX) use per-ticket qualifying-oracle test-first gates, oracle exit-criteria checks, and phase ordering via update_ticket and verify_checkpoint; metric regressions are warnings during a port.
- Boundary contracts are draft and unverified. This tool cannot verify ABI compatibility, struct layout, ownership, or type equivalence.
- This tool never executes commands and never fabricates target build/test commands. Replace every SUPPLY: placeholder manually.
