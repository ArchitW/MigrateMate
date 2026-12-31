# Security Policy

## Supported Versions

MigrateMate is pre-1.0. Only the latest `0.1.x` release line receives security fixes on a best-effort basis.

| Version | Supported |
| ------- | --------- |
| `0.1.x` | Best-effort |
| `< 0.1.0` | No |

## Reporting a Vulnerability

Report suspected vulnerabilities privately through GitHub private vulnerability reporting:

1. Open the repository Security tab.
2. Select **Advisories**.
3. Click **Report a vulnerability**.

Do not open a public issue for security reports.

If private vulnerability reporting is unavailable, open a minimal issue at https://github.com/ArchitW/MigrateMate/issues asking the maintainer to establish a private channel. Do not post exploit details, secrets, or private source code in a public issue.

Include:

- A clear description of the vulnerability and its impact.
- Minimal reproduction steps or proof of concept without real secrets or private source code.
- Affected version, operating system, Node.js version, and MCP client.

## Response Expectations

MigrateMate is maintained by a solo maintainer. Reports are reviewed and fixed on a best-effort basis, with no guaranteed response SLA.

## Scope

### In Scope

- Bypassing the `submit_skill_pr`, `capture_golden_master`, or `verify_equivalence` `confirmed: true` consent gate.
- Command injection or shell invocation via `capture_golden_master` or `verify_equivalence` (execution must use argv arrays with no shell and `cwd` constrained inside `<repoPath>`).
- Any write outside `<repoPath>/.migratemate` by analysis, planning, reporting, ticket, or oracle tools.
- Path traversal via tool inputs.
- Bypassing recipe schema validation to inject malicious recipes.
- Prompt injection in analyzed repository content that causes unconsented tool calls.

Note: Captured oracle artifacts under `<repoPath>/.migratemate/oracles/` may contain secrets or PII emitted by the analyzed command; review artifacts before sharing and never commit them.

### Out of Scope

- Vulnerabilities inside a user's own analyzed repository.
- The documented `force=true` bypass on test-first ticket gates, which is intentional behavior logged to `<repoPath>/.migratemate/decisions.md`.

## Tool Annotations

MCP `ToolAnnotations` (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) declared by MigrateMate are advisory hints for clients, not a security boundary. Consent gates (`confirmed: true`), the `<repoPath>/.migratemate` write sandbox, no-shell argv execution, and recipe/input schema validation remain the enforcement mechanisms.
