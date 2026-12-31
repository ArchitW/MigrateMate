# C99 → Rust End-to-End Port Case Study (First Verified Pair)

- **Date:** `2026-12-31`
- **Branch:** `docs/c99-to-rust-case-study` (base: `main` at `13d03a9`, after PR #32)
- **Outcome:** **Verified end to end** after fixing five defects uncovered during the initial dry run (D1–D5) plus unit filtering (D7). `4/4` zero-normalizer oracles are `equivalent` on a clean git tree (`git.dirty: false`), the negative phase-ordering gate failed verbatim with `TEST_GATE_FAILED`, `P-001` (`dual-run`) and `P-002` (`cutover`) passed `verify_checkpoint` and moved to `done`, and `P-003` (`decommission`) stays `todo` (documented, not executed).
- **Recipe promotion decision:** **Promoted `c99-to-rust` from `status: draft` to `status: stable`.** `generate_port_plan(c -> rust)` now derives `supportTier: "verified pair"` dynamically from the bundled index.

## 1. Environment & Toolchain

| Component | Version / Detail |
| --- | --- |
| OS | Linux (Ubuntu) |
| Node.js | `v26.15.1` |
| C compiler | `gcc (Ubuntu 15.2.0-16ubuntu1) 15.2.0` (`/usr/bin/cc`, `/usr/bin/gcc`); `clang` not installed |
| Sanitizers | `-fsanitize=address,undefined` verified working with `gcc -std=c99 -Wall -Wextra -Werror` |
| Rust | `rustc 1.100.1 (20ddd0171 2026-11-25)`, `cargo 1.100.1 (3acc79c0c 2026-11-05)` |
| MigrateMate MCP | `0.1.0` (`18` tools, `16` profiles, `109` bundled recipes, offline isolated cache) |

## 2. Teaching Fixture (`examples/c99-port-demo/`)

- **C99 source:** `134` lines total across `src/stats.h` (20), `src/checksum.c` (17), `src/counter.c` (31), and `src/main.c` (66).
- **Build:** `Makefile` using `-std=c99 -Wall -Wextra -Werror`.
- **Samples:** `samples/hello.txt`, `samples/punctuation.txt`, `samples/empty.txt`.
- **Stdin helper:** `run-stdin.mjs` (small no-shell Node script that pipes a sample file into `<binary> -`).
- **Rust port:** `examples/c99-port-demo/rust/` — `std`-only Cargo crate, zero `crates.io` dependencies, outside the `pnpm` workspace, never built by CI. `cargo test --offline` passed `2/2` unit tests.
- **Deterministic Git history:** `make-history.mjs` builds a 5-commit scratch repo (`HEAD`: `6eebe8648e96d6efe71ed4c3372111fa9c0e14a7`) inside a temporary directory so no nested `.git` exists in MigrateMate. `src/counter.c` is the highest-churn hotspot (`4` commits, `churn: 37`, `hotspotScore: 11`).

## 3. Sanitizer Pre-Check (C99 Before Capture)

All 4 inputs ran cleanly under `build/textstats-san` (`-std=c99 -Wall -Wextra -Werror -g -O1 -fsanitize=address,undefined`) with exit code `0` and zero sanitizer diagnostics:

| Input | argv | Exit | Output |
| --- | --- | ---: | --- |
| `hello.txt` | `["build/textstats-san", "samples/hello.txt"]` | `0` | `lines=3 words=12 bytes=85 checksum=58d108ae` |
| `punctuation.txt` | `["build/textstats-san", "samples/punctuation.txt"]` | `0` | `lines=2 words=8 bytes=58 checksum=d0726083` |
| `empty.txt` | `["build/textstats-san", "samples/empty.txt"]` | `0` | `lines=0 words=0 bytes=0 checksum=811c9dc5` |
| `stdin(hello.txt)` | `["node", "run-stdin.mjs", "build/textstats-san", "samples/hello.txt"]` | `0` | `lines=3 words=12 bytes=85 checksum=58d108ae` |

## 4. Oracle Capture & Equivalence Verdict Table

Every oracle used **zero normalizers (`normalizers: []`)**, `stabilityRuns: 2`, and `confirmed: true`.

| Oracle ID | Capture argv | Verify argv (Rust release) | Exit (C / Rs) | Stable | `git.dirty` | Verdict |
| --- | --- | --- | :---: | :---: | :---: | :---: |
| `demo-cli-file` | `["build/textstats", "samples/hello.txt"]` | `["rust/target/release/textstats-rs", "samples/hello.txt"]` | `0 / 0` | `true` | `false` | **`equivalent`** |
| `demo-cli-punctuation` | `["build/textstats", "samples/punctuation.txt"]` | `["rust/target/release/textstats-rs", "samples/punctuation.txt"]` | `0 / 0` | `true` | `false` | **`equivalent`** |
| `demo-cli-empty` | `["build/textstats", "samples/empty.txt"]` | `["rust/target/release/textstats-rs", "samples/empty.txt"]` | `0 / 0` | `true` | `false` | **`equivalent`** |
| `demo-cli-stdin` | `["node", "run-stdin.mjs", "build/textstats", "samples/hello.txt"]` | `["node", "run-stdin.mjs", "rust/target/release/textstats-rs", "samples/hello.txt"]` | `0 / 0` | `true` | `false` | **`equivalent`** |

Note on driver idempotency: when `scripts/runPortCaseStudy.mjs --confirmed` runs a second time, it compares canonical workspace snapshots (normalizing ephemeral temp `repoPath`, ISO timestamps `capturedAt`/`generatedAt`/`createdAt`/`updatedAt`/`timestamp`, and `verifications/<stamp>-<nonce>.json` filenames). When semantically identical, it keeps the original unmodified oracle artifacts on disk and reports `IDEMPOTENT`.

## 5. Key Tool Outputs (Trimmed Real Evidence)

### `analyze_repository`
- Detected `ecosystem: "c"`, `ecosystems: ["c", "rust"]`, `languages: ["c", "javascript", "rust"]`.
- Runtime detected `versions: { "c": "c99" }` from `Makefile`.
- Testing detected `cargo test` (`testFiles: 1`, `confidence: "high"`).
- Metrics (`8` scanned files): `0` SQL concatenations, `0` unguarded redirects, `0` hardcoded secrets, `0` XSS sinks, `0` deprecated runtime APIs, `0` error suppressions, `0` webroot clutter. Baseline = current (`unchanged`).

### `analyze_hotspots`
- Analyzed `5` commits; `src/counter.c` ranked #1 (`commits: 4`, `churn: 37`, `complexity: 17`, `hotspotScore: 11`).

### `map_dependencies`
- `edgeCount: 3`, `entrypoints: ["src/checksum.c", "src/counter.c", "src/main.c"]`, `cycles: []`, `unresolvedCount: 0`.
- `cBuildInfo.standards: ["c99"]`, `buildFiles: ["Makefile"]`, `compileCommandsPresent: false`.

### `generate_port_plan`
- Auto-detected `sourceEcosystem: "c"`, `targetEcosystem: "rust"`, `supportTier: "verified pair"`, `graphIncomplete: false`.
- Produced `4` C units and `12` port tickets (`P-001`..`P-012`):
  1. `src-checksum-c` (`fanIn: 0`, `churn: 17`)
  2. `src-counter-c` (`fanIn: 0`, `churn: 37`)
  3. `src-main-c` (`fanIn: 0`, `churn: 66`)
  4. `src-stats-h` (`fanIn: 3`, `churn: 20`)
- Extracted all 4 real C99 signatures into `contracts/src-stats-h.md`:
  - `uint32_t fnv1a_init(void);`
  - `uint32_t fnv1a_update(uint32_t hash, const unsigned char *data, size_t len);`
  - `void stats_init(TextStats *stats);`
  - `void stats_feed(TextStats *stats, const unsigned char *data, size_t len, int *in_word);`

### `recommend_recipes`
- After promotion to `status: stable`, `c99-to-rust` matches by default (`includeDrafts: false`, `priority: "high"`, `confidence: "high"`, evidence: `c 99 detected in Makefile`, `Indicator "c99"`, `Tag 'c'`, `Tag 'rust'`).

### `suggest_seams`
- Analyzed `8` files, returned `blockerCount: 0`, `seams: []`, `characterizationStubs: []`. As expected from the C profile (`capabilities.seamDetection: "none"`), MigrateMate does not perform C-specific seam detection.

### `generate_report(overwrite: true)` Survival Check
- `survivedPortMap: true` (`port-map.md`)
- `survivedContracts: true` (`contracts/*.md`)
- `survivedPortTickets: true` (`tickets/P-001`..`P-012`, rich port markdown preserved)
- `survivedOracles: true` (all 4 `oracles/<id>/manifest.json` intact)
- `state.json` preserved all `["T-001", "T-002", "T-003", "T-004", "P-001", ..., "P-012"]`.

## 6. Port-Gate & Negative-Test Evidence

No `force` bypasses were used (`state.testGateBypassed` is unset).

1. **Negative test — cutover before dual-run** (`update_ticket({ ticketId: "P-002", status: "done", oracleId: "demo-cli-file" })`):
   ```json
   {"error":{"code":"TEST_GATE_FAILED","message":"Phase ordering failed: cannot complete cutover ticket P-002 before dual-run ticket P-001 is 'done' (currently 'todo'). Complete the prerequisite phase first, or pass force=true with a note (>= 5 chars) recording your bypass decision."}}
   ```
2. **Dual-run (`P-001`):** `update_ticket("in_progress")` → `verify_checkpoint("P-001")` (`passed: true`, `failures: []`) → `update_ticket("done")` (`status: "done"`).
3. **Cutover (`P-002`):** `update_ticket("in_progress")` → `verify_checkpoint("P-002")` (`passed: true`, `failures: []`) → `update_ticket("done")` (`status: "done"`).
4. **Decommission (`P-003`):** intentionally left `todo` (documented, not executed).

## 7. Defects Found During Dry Run & Fixed in This Branch

| ID | Component | Defect | Status |
| --- | --- | --- | --- |
| **D1** | `src/tools/generatePortPlan.ts`, `src/reports/workspaceDocs.ts`, `src/tools/generateReport.ts` | `generate_port_plan` did not persist `P-XXX` tickets into `state.json`; `buildTickets` dropped `"todo"` non-plan tickets; `generate_report` overwrote port ticket markdown. | **Fixed** (persists `P-XXX` with `order >= 1000`, preserves port tickets and markdown on `generate_report(overwrite: true)`). |
| **D2** | `src/oracles/oracleRunner.ts` | `readOracleGitState` did not exclude `.migratemate/` from `git status --porcelain`. | **Fixed** (`.migratemate/` ignored; all 4 captures now record `git.dirty: false`). |
| **D3** | `src/analyzers/generic/analyzeGenericRepo.ts` | Co-located C (`Makefile`) + nested Rust (`rust/Cargo.toml`) dropped `"c"` from `ecosystems`. | **Fixed** (keeps `"c"` first when root C build evidence exists alongside a nested manifest). |
| **D4** | `src/planning/portPlanner.ts` | `const hasVerifiedPair = false;` was hardcoded. | **Fixed** (derived live from bundled `kind: "port"` + `status: "stable"` index entries). |
| **D5** | `src/planning/portPlanner.ts` | Stale `PORT_KNOWN_LIMITATIONS[0]` text claimed gates were not port-aware. | **Fixed** (updated to match PR #30 behavior). |
| **D6** | `src/tools/captureGoldenMaster.ts` | No native `stdin` option. | Deferred (optional enhancement; driver uses `run-stdin.mjs`). |
| **D7** | `src/planning/portPlanner.ts` | Included non-C helper scripts and `rust/src/*.rs` in C port units. | **Fixed** (filters C port plan units to `.c`/`.h` files; `4` units / `12` tickets). |

*Also noted (repo oddity, not modified): `CONTRIBUTING.md` is listed in `.gitignore` yet tracked in git.*

## 8. Decommission Phase (Documented, Not Executed)

Per case-study scope, the C99 `decommission` phase (`P-003`) is **documented only** and was **not executed**:
- Keep `src/*.c` and `src/stats.h` intact so `build/textstats` remains available for rollback and differential comparison.
- When retiring C after production soak, remove `src/*.c` and obsolete `Makefile` targets in a dedicated cleanup commit while re-running `verify_equivalence` against all 4 frozen oracles.

## 9. Unverified Items

- In-process FFI `staticlib` / `#[repr(C)]` linking (`cbindgen`/`bindgen`) — this case study exercised CLI-boundary equivalence.
- `c2rust`, `cargo geiger`, and `cargo miri` (not installed locally; not required by the case study).
- Running `capture_golden_master` on Windows (POSIX process-group kill used on Linux).
