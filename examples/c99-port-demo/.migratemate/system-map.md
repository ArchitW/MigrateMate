# System Comprehension Map

- Repository: `<REPO_ROOT>`
- Production source files scanned: 8
- Internal dependency edges: 3

## Shared Hubs (High Fan-In)

- `src/stats.h` — imported by 3 file(s), imports 0

## Entrypoints

- `src/checksum.c`
- `src/counter.c`
- `src/main.c`

## Orphan / Backup Candidates

- `make-history.mjs`
- `run-stdin.mjs`
- `rust/src/lib.rs`
- `rust/src/main.rs`

## Top Dependency Flows

```mermaid
flowchart LR
  src_checksum_c["src/checksum.c"] --> src_stats_h["src/stats.h"]
  src_counter_c["src/counter.c"] --> src_stats_h["src/stats.h"]
  src_main_c["src/main.c"] --> src_stats_h["src/stats.h"]
```
