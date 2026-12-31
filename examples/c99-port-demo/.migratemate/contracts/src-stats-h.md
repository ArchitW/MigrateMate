# Draft Boundary Contract: src-stats-h

- **Status:** `draft, unverified`
- **Boundary Kind:** `ffi`
- **Direction:** `c` -> `rust`
- **Provisional:** no
- **Verification Warning:** This tool cannot verify ABI, struct layout, memory ownership, or type compatibility. Human review is mandatory before implementation.

## Unit Files

- `src/stats.h`

## Candidate Public Signatures

```c
src/stats.h: uint32_t fnv1a_init(void);
src/stats.h: uint32_t fnv1a_update(uint32_t hash, const unsigned char *data, size_t len);
src/stats.h: void stats_init(TextStats *stats);
src/stats.h: void stats_feed(TextStats *stats, const unsigned char *data, size_t len, int *in_word);
```

## Required Human Decisions

- [ ] Confirm error mapping across the boundary.
- [ ] Confirm memory/resource ownership and lifetime (if `ffi`).
- [ ] Confirm nondeterminism normalization rules for `capture_golden_master`.
- [ ] Confirm rollback path survives cutover.
