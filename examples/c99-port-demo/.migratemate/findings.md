# Repository Findings

- Repository: `<REPO_ROOT>`
- Ecosystems: c, rust
- Overall risk: medium

## Code Metrics & Delta

| Metric | Baseline | Current | Delta | Status |
|---|---|---|---|---|
| Application test files | 1 | 1 | 0 | unchanged |
| SQL concatenation sites | 0 | 0 | 0 | unchanged |
| Unguarded redirects | 0 | 0 | 0 | unchanged |
| Hardcoded secrets | 0 | 0 | 0 | unchanged |
| XSS output sinks | 0 | 0 | 0 | unchanged |
| Deprecated runtime APIs | 0 | 0 | 0 | unchanged |
| Silent error suppressions | 0 | 0 | 0 | unchanged |
| Webroot clutter / backup files | 0 | 0 | 0 | unchanged |

## F-001: No CI configuration detected

- Severity: medium
- Area: `ci-not-detected`
- Summary: No CI provider detected

**Evidence**

- No CI provider detected

## F-002: No Docker configuration detected

- Severity: low
- Area: `docker-not-detected`
- Summary: No Dockerfile or docker-compose file detected

**Evidence**

- No Dockerfile or docker-compose file detected
