# C99 Port Demo (`textstats`)

This directory is a **teaching fixture** containing an intentionally small, legacy-style C99 CLI (`src/`, ~120 LOC) and its std-only Rust port (`rust/`).

It exists to provide reproducible, committed evidence for MigrateMate's port stack:
- C ecosystem profile (`-std=c99` detection and `#include` graph)
- `generate_port_plan` (`port-map.md`, draft `contracts/`, and `P-XXX` port tickets)
- `capture_golden_master` and `verify_equivalence` (zero-normalizer byte-identical CLI comparison)
- `update_ticket` and `verify_checkpoint` port-gate checks (including real blocker findings if any)

## Build & Sanitize (C99)

```bash
make
make sanitize
./build/textstats-san samples/hello.txt
./build/textstats-san samples/punctuation.txt
./build/textstats-san samples/empty.txt
./build/textstats-san - < samples/hello.txt
```

## Build & Test (Rust)

```bash
cargo test --manifest-path rust/Cargo.toml --offline
cargo build --manifest-path rust/Cargo.toml --release --offline
```

Output format is strictly deterministic across platforms and locales:

```text
lines=<n> words=<n> bytes=<n> checksum=<8-hex>
```

Never commit `*.o`, `build/`, or `rust/target/`.
