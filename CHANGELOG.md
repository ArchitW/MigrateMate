# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

> **0.x Stability Policy:** MigrateMate is pre-1.0. Tool schemas and `.migratemate/` workspace files may change in minor releases (`0.x.0`). `state.json` evolution is additive where practical (for example, tickets without a `kind` field default to `"upgrade"`).

## [Unreleased]

## [0.1.0] - 2026-12-31

Initial public release of `@migratemate/mcp-server` (`18` annotated MCP tools, `1` static derived resource `migratemate://support-matrix`, `16` ecosystem profiles, `109` bundled migration recipes across `16` ecosystems, and an end-to-end verified `c99-to-rust` port pair).

### Added

- **MCP server & packaging (`PR #9`, `PR #32`):**
  - Publishable `@migratemate/mcp-server` package (`version: 0.1.0`, `engines: >=22`, `files: [dist, bundled, README.md, LICENSE]`, `publishConfig.access: public`, executable shebang in `dist/index.js`, `mcpName: io.github.ArchitW/migratemate`, package `README.md`, `LICENSE`).
  - `bundled/` asset packaging (`recipes`, `schemas`, `templates`) via `prepack` (`preparePackageAssets.mjs`) and installed-first asset path resolution with repo-root fallback.
  - GitHub Actions provenance release workflow (`.github/workflows/release.yml`) triggered by `v*.*.*` tags with tag-vs-package verification and pre-publish tarball smoke testing (`scripts/smokeInstalledPackage.mjs`).
  - Official MCP Registry manifest (`server.json`, schema `2025-12-11`), listing kit (`release/LISTINGS.md`), and maintainer release runbook (`release/RUNBOOK.md`).
  - Explicit MCP `ToolAnnotations` (`title`, `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) on all 18 tools, backed by an offline zero-write honesty test.
  - Static derived MCP resource `migratemate://support-matrix` (`application/json`) computed live from `src/profiles/` and bundled recipe indexes.
- **Core analysis, planning, and workspace tools (`14` baseline tools):**
  - `analyze_repository`, `analyze_hotspots`, `map_dependencies`, `suggest_seams`, `refresh_recipes`, `search_recipes`, `get_recipe`, `recommend_recipes`, `generate_migration_plan`, `generate_report`, `update_ticket`, `verify_checkpoint`, `scaffold_skill`, and `submit_skill_pr`.
  - Polyglot repository detection across 16 ecosystems, 40+ file languages, manifests, frameworks, test runners, CI providers, and Docker/Compose setups.
  - Source code metric engine (`sqlConcatenation`, `unguardedRedirects`, redacted `hardcodedSecrets`, `xssSinks`, `deprecatedRuntimeApis`, `errorSuppression`, `webrootClutter`) with baseline-vs-current deltas in `state.json` and `findings.md`.
  - Incremental `.migratemate/` workspace with `T-001` test-first gates and audited `force: true` user bypass recording in `decisions.md`.
- **Diagnostics & cross-language port stack (`PR #11`, `PR #27`, `PR #28`, `PR #29`, `PR #30`, `PR #31`, `PR #33`):**
  - Read-only `doctor` MCP tool (`15` tools total) checking Node.js version, `git`, server version, bundled assets, recipe indexes, recipe cache integrity, optional workspace health, and opt-in network reachability.
  - C ecosystem profile enhancements (`src/profiles/c.ts`, `src/analyzers/c/cIncludeExtractor.ts`): static `#include` dependency graph (build-system TU entrypoints, low-confidence unlisted `.c` orphans, guarded vs unguarded header cycle severity, `#if 0`/comment skipping, unresolved macro/missing includes, edge confidence, header/source pairing, C++ stdlib exclusion) and `-std` / `CMAKE_C_STANDARD` / `compile_commands.json` language-standard detection.
  - Consent-gated `capture_golden_master` and `verify_equivalence` tools (`17` tools total): no-shell argv execution, `cwd` constrained to `repoPath`, process-group timeout kill, per-stream byte caps, allowlisted env keys, frozen normalizers, three-state verdicts (`equivalent` | `divergent` | `inconclusive`), stability runs, `decisions.md` overwrite logging, and standing defect/`T-001` caveat.
  - Deterministic `generate_port_plan` tool (`18` tools total): writes `port-map.md`, draft boundary contracts under `contracts/`, and oracle-based `P-XXX` port tickets under `.migratemate/` (persisted in `state.json` with `order >= 1000`), with cycle grouping, uncertainty propagation, dynamic `supportTier` derivation, and `SUPPLY:` placeholders.
  - Port-aware verification gates in `update_ticket` and `verify_checkpoint`: optional ticket `kind` (`"upgrade"` default | `"port"`), per-ticket qualifying-oracle test-first satisfaction (never touches workspace-global `state.testGateBypassed`), metric regressions demoted to warnings for port tickets, oracle-based `exitCriteria` evaluation with staleness checks, phase ordering (`dual-run` → `cutover` → `decommission`), and port Two-Hats parity-phase warnings.
  - Optional `kind` (`"upgrade"` | `"port"`) and `port` (`{ strategy, boundary, oracle }`) fields in `recipe.schema.json`, `recipe-index.schema.json`, and `recipeTypes.ts`.
  - End-to-end C99 → Rust port case study (`examples/c99-port-demo/`, `CASE-STUDY.md`, `scripts/runPortCaseStudy.mjs`, CI-safe `tests/integration/portCaseStudy.test.ts`) verifying `4/4` zero-normalizer oracles `equivalent` (`git.dirty: false`, ASan/UBSan clean), negative phase-ordering gate rejection (`TEST_GATE_FAILED`), `P-001`/`P-002` passing `verify_checkpoint`, and `P-003` decommission documented only.
- **Freshness guard, ecosystems & community health (`PR #8`, `PR #10`, `PR #23`, `PR #24`):**
  - Warn-only recipe freshness guard (`pnpm check:freshness`, optional `verifiedAt` and `freshness` schema fields, `.github/workflows/recipe-freshness.yml`).
  - Priority 3 ecosystems (`c`, `cpp`, `perl`, `swift`, `dart`; VB.NET stays under `dotnet`).
  - Community files: `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/ISSUE_TEMPLATE/`, `.github/pull_request_template.md`, and extended `CONTRIBUTING.md` (routing contacts to GitHub issues / private vulnerability reporting).
- **109 bundled recipes across 16 ecosystems (`PR #7`, `PR #12`–`#21`, `PR #24`, `PR #25`, `PR #31`, `PR #33`):**
  - Runtime EOL warnings on `node-12-to-18` and `node-14-to-20`; added `node-20-to-24`.
  - JavaScript: `express-4-to-5`, `request-to-undici`, `moment-to-temporal`, `enzyme-to-testing-library`, `vue-2-to-3`, `jquery-to-vanilla`, `webpack-to-vite`, `commonjs-to-esm` (updated), `react-class-to-hooks`, `angularjs-to-angular`, `eslint-8-to-9-flat-config`, `jest-to-vitest`.
  - PHP: `php-7-4-to-8-3`, `mysql-ext-to-pdo`, `laravel-legacy-to-11`, `phpunit-9-to-11`, `php-8-3-to-8-4`, `laravel-11-to-13`.
  - Python: `python-2-to-3`, `python-3-10-to-3-13`, `django-2-2-to-5-2`, `sqlalchemy-1-to-2`, `pydantic-1-to-2`, `setup-py-to-pyproject-toml`, `flask-1-to-3`, `unittest-to-pytest`.
  - Java: `java-8-to-17`, `java-17-to-21`, `javax-to-jakarta`, `spring-boot-2-to-3`, `junit-4-to-5`, `log4j-1-to-2`.
  - .NET: `dotnet-framework-to-dotnet-10`, `ef6-to-ef-core`, `aspnet-mvc-to-core`, `newtonsoft-json-to-system-text-json`, `vbnet-framework-to-dotnet-10`.
  - Database: `expand-and-contract-schema-migration`, `mysql-5-7-to-8-4`, `postgresql-major-upgrade`.
  - Go: `gopath-dep-to-go-modules`, `io-ioutil-to-os-io`, `go-legacy-to-supported`, `gorilla-mux-to-stdlib-or-chi`.
  - Rust: `rust-edition-2018-to-2021`, `rust-edition-2021-to-2024`, `async-std-to-tokio`, `failure-to-thiserror-anyhow`.
  - Ruby & TypeScript: `ruby-2-7-to-3-4`, `rails-6-to-7`, `rails-7-to-8`, `javascript-to-typescript`, `tslint-to-eslint`, `tsconfig-strict-mode`.
  - Priority 3 starters & port pair: `autotools-make-to-cmake`, `c99-to-rust` *(promoted to `stable`)*, `cpp11-to-cpp17`, `perl-modernization-strict-warnings`, `objc-to-swift-interop`, `dart-2-to-3-null-safety`.
  - General stack-agnostic baselines: `strangler-fig-migration` (deepened), `branch-by-abstraction` (deepened), `golden-master-approval-testing` (deepened, `requiresTests: false`), `dual-run-verification`, `feature-flag-cutover` (deepened).

### Changed

- Single-sourced server version via `src/utils/serverVersion.ts` (shared by `src/server.ts`, `src/tools/doctor.ts`, and `src/tools/captureGoldenMaster.ts`), with repo-layout and installed-tarball regression tests.
- *(internal / refactor, `PR #26`)* Replaced hardcoded ecosystem list in `src/ecosystems.ts` with the data-driven TypeScript profile registry under `src/profiles/`.
- Synced bundled recipe counts across documentation (`PR #22`, `PR #24`, `PR #32`, `PR #33`).

### Fixed

- **Port stack & case-study fixes (`PR #33`):** `generate_port_plan` persists `P-XXX` tickets into `state.json` (`order >= 1000`); `buildTickets` retains all `kind: "port"` tickets on refresh; `generate_report(overwrite: true)` preserves port-ticket Markdown; `readOracleGitState` ignores `.migratemate/`; `buildGenericAnalysis` retains `"c"` first for root C builds with nested manifests (such as `rust/Cargo.toml`); `portPlanner` derives `hasVerifiedPair` live, updates stale `PORT_KNOWN_LIMITATIONS[0]`, and filters C port units to `.c`/`.h` files.
- **Earlier hardening & analyzer fixes (`PR #1`–`#6`):** Shared schema validation and CI cleanup (`PR #3`); cache/matcher/report improvements (`PR #2`); dry-run and hill-climb fixes across manifest detection, semver target comparison, and bundled offline fallbacks (`PR #4`–`#6`).
- **CI test isolation (`PR #27`, `PR #31`):** Isolated `MIGRATEMATE_CACHE_DIR` in `cProfile.test.ts` and pre-seeded temp cache in `portRecipe.test.ts`.

### Security

- Path-safety, traversal blocking, and symlink containment across analyzers, recipe cache, and `.migratemate/` report writers (`PR #1`).
- Consent gates (`confirmed: true`) required before executing project commands (`capture_golden_master`, `verify_equivalence`) or opening upstream PRs (`submit_skill_pr`), with no-shell argv execution, `cwd` confinement, timeouts, byte caps, and allowlisted environment variables.
- Honest MCP `ToolAnnotations` preventing read-only auto-approval for tools that lazily refresh/write the recipe cache (`get_recipe`, `recommend_recipes`, `generate_migration_plan`, `scaffold_skill`).
- Redacted hardcoded-secret metric reporting and standing warning against committing sensitive oracle captures.
