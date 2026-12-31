# MigrateMate Repository Report

## Summary

- Repository: `<REPO_ROOT>`
- Project: textstats-rust
- Ecosystem: c
- Ecosystems: c, rust
- Overall risk: medium
- Migration readiness: medium
- Test confidence: high
- Recommended recipes: 2
- Migration plan steps: 4

## Detected Stack

- c
- javascript
- rust
- Frameworks: None detected
- Build tools: cargo

## Package Manager

- cargo

## Runtime

- c: c99
- Sources: Makefile

## Dependencies

### Dependencies

- None detected.

### Dev Dependencies

- None detected.

## Testing

- Detected: yes
- Frameworks: cargo test
- Test files: 1
- Test scripts: None
- Coverage detected: no
- Confidence: high

## CI/CD

- Detected: no
- Providers: None
- CI runtime versions: None

## Docker

- Detected: no
- Base images: None

## Code Metrics

- Scanned source files: 8
- SQL concatenation sites: 0
- Unguarded redirects: 0
- Hardcoded secrets: 0
- XSS output sinks: 0
- Deprecated runtime APIs: 0
- Silent error suppressions: 0
- Webroot clutter files: 0

## Risks

### No CI configuration detected (medium)

- No CI provider detected

### No Docker configuration detected (low)

- No Dockerfile or docker-compose file detected

## Migration Readiness

- Readiness: medium
- Overall risk: medium
- Test confidence: high

## Recommended Next Steps

1. Upgrade runtime (runtime, risk: high)
2. Upgrade build tools (build-tools, risk: medium)
3. Post-migration shim and artifact cleanup (shim-cleanup, risk: low)
4. Final validation (validation, risk: low)
