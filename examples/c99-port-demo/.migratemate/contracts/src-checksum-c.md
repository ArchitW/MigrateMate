# Draft Boundary Contract: src-checksum-c

- **Status:** `draft, unverified`
- **Boundary Kind:** `ffi`
- **Direction:** `c` -> `rust`
- **Provisional:** no
- **Verification Warning:** This tool cannot verify ABI, struct layout, memory ownership, or type compatibility. Human review is mandatory before implementation.

## Unit Files

- `src/checksum.c`

## Candidate Public Signatures

- `SUPPLY:` No public signatures extracted automatically for this unit. Define inputs, outputs, error conventions, and ownership/lifetime rules here.

## Required Human Decisions

- [ ] Confirm error mapping across the boundary.
- [ ] Confirm memory/resource ownership and lifetime (if `ffi`).
- [ ] Confirm nondeterminism normalization rules for `capture_golden_master`.
- [ ] Confirm rollback path survives cutover.
