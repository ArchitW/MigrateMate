# MigrateMate

[![npm version](https://img.shields.io/npm/v/@migratemate/mcp-server.svg)](https://www.npmjs.com/package/@migratemate/mcp-server)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Tests](https://github.com/ArchitW/MigrateMate/actions/workflows/ci.yml/badge.svg)](https://github.com/ArchitW/MigrateMate/actions/workflows/ci.yml)

MigrateMate is an open-source MCP server for incremental, evidence-driven legacy codebase modernization.

It analyzes repositories across ecosystems, measures code risks and metric deltas, mines Git hotspots, maps internal file dependencies, recommends test seams and out-of-the-box skills, and maintains a resumable migration workspace.

## Features

- **Polyglot Stack Detection:** Detects 16 ecosystems, 40+ file languages, manifests, workspaces, lockfiles, package managers, frameworks, test frameworks, CI providers, and Docker/Compose setups.
- **Source Code Metric Engine & Delta Tracking:** Quantifies SQL concatenation, unguarded redirects, hardcoded credentials (redacted), XSS output sinks, deprecated runtime APIs, silent error suppressions, webroot clutter, and test counts, tracking baseline-vs-current deltas in `state.json` and `findings.md`.
- **Behavioral VCS Hotspots:** Mines Git churn, complexity-weighted hotspots, temporal change coupling across commits, and code ownership risks.
- **Dependency & System Comprehension Maps:** Traces static internal edges across PHP includes, JavaScript/TypeScript imports, and Python imports to surface entrypoints, shared hubs, orphan candidates, cycles, and Mermaid flow diagrams (`system-map.md`).
- **Seam Finder & Characterization Stubs:** Detects testability blockers (direct database queries, global/superglobal state, external I/O, concrete instantiations) and emits dependency-breaking techniques and characterization test skeletons.
- **Incremental Workspace & Test-First Gates:** Persists `.migratemate/` project folders (`report.md`, `migration-plan.md`, `findings.md`, `known-issues.md`, `tasks.md`, `tickets/T-XXX-*.md`, `decisions.md`, `system-map.md`, `state.json`) and enforces test-first ticket gates with audited user bypass support and Two-Hats checkpoint verification.
- **107 Bundled Skills Out of the Box:** Ships recipes across all 16 ecosystems (`javascript`: 29, `general`: 26, `php`: 11, `python`: 8, `java`: 6, `dotnet`: 5, `go`: 4, `rust`: 4, `database`: 3, `ruby`: 3, `typescript`: 3, `c`: 1, `cpp`: 1, `perl`: 1, `swift`: 1, `dart`: 1) locally with offline fallback, plus `scaffold_skill` and consent-gated `submit_skill_pr` for missing dependencies.

## Supported Ecosystems, Manifests & Frameworks

MigrateMate supports the following ecosystem identifiers (`ecosystem` enum):

`javascript`, `typescript`, `python`, `java`, `php`, `dotnet`, `ruby`, `go`, `rust`, `c`, `cpp`, `perl`, `swift`, `dart`, `database`, `general`.

### Stack & Framework Coverage

| Ecosystem | Manifests & Lockfiles | Package Managers | Frameworks Detected |
|---|---|---|---|
| **JavaScript / TypeScript** | `package.json`, `pnpm-lock.yaml`, `yarn.lock`, `package-lock.json`, `bun.lock`, `tsconfig.json` | `npm`, `yarn`, `pnpm`, `bun` | React, Next.js, Vue, Nuxt, Angular, Express, Fastify, Koa, NestJS, Svelte |
| **Python** | `requirements.txt`, `pyproject.toml` (PEP 621 / Poetry / dependency groups), `Pipfile`, `setup.py`, `uv.lock` | `pip`, `poetry`, `pipenv`, `uv` | Django, Flask, FastAPI, Tornado, Pyramid |
| **Java / JVM** (Java, Kotlin, Scala, Clojure) | `pom.xml`, `build.gradle`, `build.gradle.kts`, `build.sbt`, `project.clj` | `maven`, `gradle`, `sbt`, `leiningen` | Spring, Quarkus, Micronaut |
| **PHP** | `composer.json`, `composer.lock` (prioritizing root manifests over bundled library copies) | `composer` | Laravel, Symfony, CakePHP, CodeIgniter |
| **.NET** (C#, VB, F#) | `*.csproj`, `*.vbproj`, `*.fsproj`, `Directory.Build.props`, `Directory.Packages.props` | `nuget` | ASP.NET Core, Entity Framework Core |
| **Ruby** | `Gemfile`, `Gemfile.lock` | `bundler` | Rails, Sinatra |
| **Go** | `go.mod`, `go.sum` | `go` | Gin, Echo, Fiber, Chi |
| **Rust** | `Cargo.toml` (including `[workspace.*]`), `Cargo.lock` | `cargo` | Axum, Actix-web, Rocket, Warp |

File extension language detection also covers C, C++, Swift, Dart, Elixir, Erlang, Haskell, OCaml, Zig, Perl, Lua, Raku, Fortran, Ada, COBOL, Objective-C, Pascal, D, Julia, Nim, Lisp, Scheme, Tcl, XSLT, SQL, and Shell.

Test detection covers Jest, Vitest, Mocha, Jasmine, Ava, Cypress, Playwright, pytest, Behave, PHPUnit, JUnit, Cucumber, Kotest, Spock, TestNG, Mockito, xUnit, NUnit, MSTest, RSpec, Minitest, Capybara, Testify, Godog, `go test`, and `cargo test`.

CI and container detection covers GitHub Actions, GitLab CI, CircleCI, Jenkins, Bitbucket Pipelines, Azure Pipelines, `Dockerfile`, and `compose.yml` / `docker-compose.yml`.

## Philosophy

Legacy migration should be safe, incremental, measurable, and auditable.

MigrateMate does not blindly rewrite your application. It helps you understand dependencies, locate high-risk hotspots, establish characterization seams, measure progress before and after every step, and retire temporary shims cleanly.

## Installation

Build and run MigrateMate locally from source (recommended today):

```bash
pnpm install
pnpm --filter @migratemate/mcp-server build
```

Then point your MCP client at the absolute path to `packages/mcp-server/dist/index.js` using `node`.

Once published (npm release pending, `v0.1.0`), you will also be able to run MigrateMate directly with `npx`:

```bash
npx -y @migratemate/mcp-server
```

## MCP Client Configuration

### Claude Desktop / Cursor (Local Build)

Add this server to `claude_desktop_config.json` or `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "migratemate": {
      "command": "node",
      "args": ["/absolute/path/to/MigrateMate/packages/mcp-server/dist/index.js"]
    }
  }
}
```

### Claude Desktop / Cursor (`npx` — npm release pending `v0.1.0`)

```json
{
  "mcpServers": {
    "migratemate": {
      "command": "npx",
      "args": ["-y", "@migratemate/mcp-server"]
    }
  }
}
```

### VS Code

Add this server to `.vscode/mcp.json`:

```json
{
  "servers": {
    "migratemate": {
      "type": "stdio",
      "command": "node",
      "args": ["/absolute/path/to/MigrateMate/packages/mcp-server/dist/index.js"]
    }
  }
}
```

Once published (`v0.1.0`), replace `command` with `npx` and `args` with `["-y", "@migratemate/mcp-server"]`.

## Tools

MigrateMate exposes 18 MCP tools (all declare explicit MCP `ToolAnnotations` advisory hints):

- `doctor`: Run read-only setup, bundled asset, recipe index, recipe cache, and optional workspace/network diagnostics without writing files.
- `capture_golden_master`: Consent-gated (`confirmed: true`) capture of stdout, stderr, and exit code from the current implementation into `<repoPath>/.migratemate/oracles/<id>/` without a shell (records explicit frozen normalizers, git state, and standing defect caveat; does not satisfy `T-001`).
- `verify_equivalence`: Consent-gated (`confirmed: true`) comparison of a candidate command against a frozen golden-master oracle using only manifest normalizers, returning `equivalent`, `divergent`, or `inconclusive` (writes reports only under `.migratemate/oracles/`).
- `generate_port_plan`: Build a deterministic port-map plan (`port-map.md`, draft boundary contracts under `contracts/`, and oracle-based `P-XXX` port tickets) from dependency graphs, build membership, and Git churn. Executes no commands and never fabricates target build/test invocations.

- `analyze_repository`: Analyze a local repository of any language (stack, manifests, runtime versions including C `-std` flags from `Makefile`/`CMakeLists.txt`/`compile_commands.json`, tests, CI, Docker, risks, and source code metrics). A repository with no manifest gets a partial analysis with a warning.
- `analyze_hotspots`: Mine Git commit history for churn, complexity-weighted hotspots, cross-directory temporal coupling, and author ownership risks (skips cleanly outside Git repositories).
- `map_dependencies`: Build a static internal file dependency graph across PHP includes, JS/TS imports, Python imports, and C `#include` directives to identify entrypoints, high fan-in hubs, orphan candidates, circular dependencies, and Mermaid diagrams. For C, reports edge confidence (`resolved` / `include-path`), unresolved macro/missing includes, guarded vs unguarded header cycles, and build-system TU membership (full C++ semantics such as namespaces, templates, and `using` are out of scope).
- `suggest_seams`: Detect testability blockers (database calls, superglobals/env, external I/O, concrete instantiations) and suggest dependency-breaking seam techniques and characterization test stubs.
- `refresh_recipes`: Download and validate the latest recipe index for an ecosystem from GitHub (with bundled fallback when offline).
- `search_recipes`: Search cached or bundled recipe metadata by text, category, tag, risk, or status.
- `get_recipe`: Read the full Markdown for a recipe ID (using cache, GitHub, or bundled recipes).
- `recommend_recipes`: Match detected ecosystems plus bundled `general` baseline skills to repository analysis with evidence, filter out already-satisfied upgrade targets, and list uncovered packages in `missingSkills`.
- `generate_migration_plan`: Build an ordered, risk-ranked migration plan with pain categories, validation commands, per-step `exitCriteria`, rollback guidance, and a post-migration `shim-cleanup` step.
- `generate_report`: Write or incrementally refresh the `<repoPath>/.migratemate/` project workspace (`report.md`, `migration-plan.md`, `findings.md`, `known-issues.md`, `tasks.md`, `tickets/*.md`, `decisions.md`, `system-map.md`, `state.json`, and `recommended-recipes.md`), preserving existing ticket progress, decisions, baseline metrics, and known issues on `overwrite=true`.
- `update_ticket`: Update ticket status (`todo`, `in_progress`, `done`, `blocked`) and session notes across `state.json`, `tasks.md`, `findings.md`, and the ticket file while refreshing code metric deltas and enforcing `T-001` test-first gates for upgrades (or logging explicit `force=true` user bypasses in `decisions.md`). Port tickets use per-ticket qualifying-oracle satisfaction and phase-ordering checks without setting the global bypass flag.
- `verify_checkpoint`: Check ticket `exitCriteria` (evaluated for port tickets with oracle staleness checks), detect code-metric regressions against baseline (warnings for port tickets, failures for upgrades), and run Two-Hats diff scope checks before marking a ticket `done`.
- `scaffold_skill`: Create a draft skill from `templates/skill.md` for an uncovered dependency without writing files. Requires live research before submission.
- `submit_skill_pr`: Validate a completed skill (requiring a `## Research` section with real source URLs and check dates) and open a pull request on `ArchitW/MigrateMate` after explicit user confirmation (`confirmed: true`).

## Support Matrix

Read the live, derived support matrix via the static MCP resource `migratemate://support-matrix` (`application/json`). It is computed at read time from `src/profiles/` and bundled recipe indexes (including `kind: "port"` recipes and their real `draft`/`stable` status).

*Snapshot (`2026-12-31`, `16` profiles, `109` bundled recipes — read `migratemate://support-matrix` for authoritative live data):*

| Ecosystem | Analyzer | Dependency Graph | Seam Detection | Bundled Recipes | Port Recipes |
| --- | --- | --- | --- | ---: | --- |
| `javascript` | `deepAnalyzer` | `supported` | `supported` | 29 | — |
| `general` | `genericOnly` | `none` | `none` | 27 | — |
| `php` | `genericOnly` | `supported` | `supported` | 11 | — |
| `python` | `genericOnly` | `supported` | `partial` | 8 | — |
| `java` | `genericOnly` | `none` | `partial` | 6 | — |
| `dotnet` | `genericOnly` | `none` | `partial` | 5 | — |
| `go` / `rust` | `genericOnly` | `none` | `partial` | 4 each | — |
| `database` / `ruby` / `typescript` | `genericOnly` | `none` (`ts`: `supported`) | `none` (`ts`: `supported`, `ruby`: `partial`) | 3 each | — |
| `c` | `genericOnly` | `supported` | `none` | 2 | `c99-to-rust` (`stable`) |
| `cpp` / `perl` / `swift` / `dart` | `genericOnly` | `none` | `none` | 1 each | — |

## Usage

Ask your MCP client:

```text
Analyze this repo and help me migrate it safely.
```

To verify your setup first:

```text
Run doctor to verify my setup.
```

Typical incremental flow:

1. Call `analyze_repository`, `analyze_hotspots`, and `map_dependencies` to inspect stack, risks, code metrics, churn hotspots, and shared dependency hubs.
2. Call `recommend_recipes` and `generate_report` to initialize `<repoPath>/.migratemate/` with plans, findings, tickets, and `system-map.md`.
3. Call `suggest_seams` on target files to create characterization tests and satisfy `T-001` (or record an explicit user bypass if skipping baseline tests).
4. Work one ticket at a time, run `verify_checkpoint`, and call `update_ticket` to record progress and metric deltas.
5. Use `scaffold_skill` and consent-gated `submit_skill_pr` when a repository dependency lacks a skill.

MigrateMate is read-only by default. `generate_report` and `update_ticket` write files only under `<repoPath>/.migratemate`. `submit_skill_pr` pushes a branch and opens a pull request only after explicit user consent.

## Case Study (C99 → Rust, First Verified Pair)

See [examples/c99-port-demo/CASE-STUDY.md](examples/c99-port-demo/CASE-STUDY.md) for committed end-to-end evidence (`4/4` zero-normalizer oracles verified `equivalent` with `git.dirty: false` and ASan/UBSan pre-check, negative phase-ordering gate failure, `P-001` dual-run and `P-002` cutover verified via `verify_checkpoint`, `P-003` decommission documented only). `c99-to-rust` is promoted to `status: stable`, and `generate_port_plan(c -> rust)` derives `supportTier: "verified pair"` dynamically.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the recipe contribution guide and development setup.

### Community

Recipes are the easiest first contribution.

- [CONTRIBUTING.md](CONTRIBUTING.md) — contribution workflow, dev setup, and checklists.
- [SECURITY.md](SECURITY.md) — private vulnerability reporting and scope.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — community standards.
- [Issue chooser](https://github.com/ArchitW/MigrateMate/issues/new/choose) — bug reports, feature requests, and recipe requests.

## License

MIT. See [LICENSE](LICENSE).
