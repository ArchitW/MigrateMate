# Recommended Recipes

## High Priority

### Port C99 Codebase Incrementally to Rust via FFI Strangler Fig

- Recipe ID: `c99-to-rust`
- Confidence: high
- Risk: high
- Requires tests: yes
- Reason: Matched signals: c 99 detected in Makefile; Indicator "c99" found in detected stack; Tag 'c' matches detected repository metadata
- Evidence:
  - c 99 detected in Makefile
  - Indicator "c99" found in detected stack
  - Tag 'c' matches detected repository metadata
  - Tag 'rust' matches detected repository metadata

## Medium Priority

No recommendations in this priority.

## Low Priority

### Migrate Autotools / Handwritten Makefile Builds to CMake

- Recipe ID: `autotools-make-to-cmake`
- Confidence: medium
- Risk: medium
- Requires tests: yes
- Reason: Matched signals: Indicator "Makefile" found in detected stack; Tag 'c' matches detected repository metadata
- Evidence:
  - Indicator "Makefile" found in detected stack
  - Tag 'c' matches detected repository metadata
