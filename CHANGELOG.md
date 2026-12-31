# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Read-only `doctor` MCP tool (15 tools total) reporting Node.js version, git availability, server package version, bundled assets, recipe indexes, recipe cache integrity, optional `.migratemate/` workspace health, and opt-in network reachability.
- Consent-gated `capture_golden_master` and `verify_equivalence` MCP tools (17 tools total): no-shell argv execution (`cwd` constrained to `repoPath`, process-group timeout kill, per-stream byte caps, allowlisted env keys), frozen manifest normalizers, three-state verdicts (`equivalent` | `divergent` | `inconclusive`), stability runs, `decisions.md` overwrite logging, and standing caveat (does not satisfy `T-001`).
- `generate_port_plan` MCP tool (18 tools total): deterministic port-map planner writing `port-map.md`, draft boundary contracts under `contracts/`, and oracle-based `P-XXX` port tickets under `<repoPath>/.migratemate/` with cycle grouping (unguarded cycles co-ported, guarded C header cycles kept separate), uncertainty propagation, support tiers, and `SUPPLY:` placeholders.
- Port-aware verification gates in `update_ticket` and `verify_checkpoint`: optional ticket `kind` (`"upgrade"` default | `"port"`), per-ticket qualifying-oracle test-first satisfaction (never touches workspace-global `state.testGateBypassed`), metric regressions demoted to warnings for port tickets, oracle-based `exitCriteria` evaluation with staleness detection, phase ordering (`dual-run` → `cutover` → `decommission`), and port Two-Hats parity-phase warnings. Upgrade ticket behavior is unchanged (`exitCriteria` remain unevaluated as a documented follow-up).
- Explicit MCP `ToolAnnotations` (`title`, `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) on all 18 tools (verified by an offline zero-write honesty test; `get_recipe`, `recommend_recipes`, `generate_migration_plan`, and `scaffold_skill` honestly declare `readOnlyHint: false, openWorldHint: true` because they can lazily refresh/write the recipe cache).
- Static derived MCP resource `migratemate://support-matrix` (`application/json`) computed at read time from `src/profiles/` and bundled recipe indexes, including `kind: "port"` recipe status and support-tier definitions.
- C99 → Rust end-to-end case study (`examples/c99-port-demo/`, `CASE-STUDY.md`, `scripts/runPortCaseStudy.mjs`, and CI-safe `tests/integration/portCaseStudy.test.ts`): `4/4` zero-normalizer oracles verified `equivalent` (`git.dirty: false`, ASan/UBSan clean), negative phase-ordering gate verified (`TEST_GATE_FAILED`), `P-001`/`P-002` passed `verify_checkpoint`, `P-003` decommission documented only. Promotes `c99-to-rust` from `draft` to `stable` (first derived `verified pair`).
- Fixed five port-stack defects discovered during the case study: `generate_port_plan` persists `P-XXX` tickets in `state.json` (`order >= 1000`) and `generate_report(overwrite: true)` preserves port tickets and their Markdown; `readOracleGitState` ignores `.migratemate/`; `buildGenericAnalysis` retains `"c"` first for root C builds with nested manifests (e.g. `rust/Cargo.toml`); `portPlanner` derives `hasVerifiedPair` dynamically from `kind: "port"` + `status: "stable"` bundled recipes, updates stale `PORT_KNOWN_LIMITATIONS[0]`, and filters C port units to `.c`/`.h` files.
- Priority 3 ecosystems added to `ECOSYSTEMS`, `recipe.schema.json`, and the generic analyzer: `c`, `cpp`, `perl`, `swift`, and `dart` (VB.NET stays under `dotnet`).
- C ecosystem profile enhancements (`src/profiles/c.ts`, `src/analyzers/c/cIncludeExtractor.ts`): static `#include` dependency extraction in `map_dependencies` (build-system TU entrypoints, low-confidence unlisted `.c` orphans, guarded vs unguarded header cycle severity, `#if 0`/comment filtering, unresolved macro/missing includes, edge confidence, header/source pairing, and C++ stdlib exclusion) plus `-std` / `CMAKE_C_STANDARD` / `compile_commands.json` language-standard detection in `analyze_repository`.

### Changed

- *(internal / refactor)* Replaced the hardcoded ecosystem list in `src/ecosystems.ts` with a data-driven TypeScript profile registry under `src/profiles/` (`no behavior change`; frozen enum set, order, and literal union type preserved; capability flags are declarative only).

### Recipes

- `express-4-to-5`: Safely upgrade a Node.js application from Express 4 to Express 5, handling `path-to-regexp` v8 route changes and async error propagation.
- `request-to-undici`: Replace the deprecated `request` HTTP client with `undici` (noting native `fetch`, `got`, and `axios` alternatives).
- `moment-to-temporal`: Replace maintenance-mode `moment.js` with TC39 `Temporal`, using `date-fns` or native `Date` as fallbacks for older browsers and runtimes.
- `enzyme-to-testing-library`: Replace Enzyme with React Testing Library to test user behavior and unblock React 18+ upgrades and `T-001` characterization tests.
- `php-7-4-to-8-3`: Upgrade a legacy PHP 7.4 codebase to PHP 8.3 in four reversible phases (`7.4→8.0`, `8.0→8.1`, `8.1→8.2`, `8.2→8.3`) with Two-Hats separation.
- `mysql-ext-to-pdo`: Replace removed PHP `ext/mysql` calls with PDO on PHP 5.x as a pre-upgrade seam before running `php-7-4-to-8-3`.
- `python-2-to-3`: Port a legacy Python 2.7 codebase to Python 3.13 using characterization tests, dual-compatible `tox`, cutover, and a separate modernization pass.
- `python-3-10-to-3-13`: Upgrade an EOL Python 3.10 codebase to Python 3.13 in three reversible minor hops (`3.10→3.11→3.12→3.13`), handling `distutils` and PEP 594 removals.
- `django-2-2-to-5-2`: Upgrade a Django 2.2 LTS application across LTS lines (`2.2→3.2→4.2→5.2`) with deprecation clearing before each bump.
- `vue-2-to-3`: Migrate an EOL Vue 2.x application to Vue 3 using `@vue/compat`.
- `jquery-to-vanilla`: Incrementally replace jQuery selectors, events, and `$.ajax` with DOM and Fetch APIs behind characterization-test seams.
- `webpack-to-vite`: Replace webpack dev server and bundling with Vite.
- `commonjs-to-esm` (updated): Add dual-package hazard warnings, `verifiedAt`, and official Node.js ESM Research sources.
- `react-class-to-hooks`: Convert React class components to function components and hooks incrementally behind RTL tests.
- `angularjs-to-angular`: Strangler-fig rewrite guidance from EOL AngularJS 1.x to modern Angular.
- `sqlalchemy-1-to-2`: Upgrade SQLAlchemy 1.x to 2.0 via 1.4 `future=True` and `SQLALCHEMY_WARN_20=1`.
- `laravel-legacy-to-11`: Step-by-step legacy Laravel upgrade toward 11 (noting Laravel 11 EOL and continuation to 12/13).
- `strangler-fig-migration`: Strangler Fig migration practice for non-in-place replacements.
- `branch-by-abstraction`: Safe dependency swaps behind a minimal shared interface.
- `golden-master-approval-testing`: Characterization/approval testing for code with no spec (feeds `T-001`).
- `feature-flag-cutover`: Temporary feature flags for reversible migration cutovers.
- `java-8-to-17`: Upgrade Java 8 to Java 17 LTS (`8→11→17`, JPMS encapsulation, removed EE modules).
- `java-17-to-21`: Upgrade Java 17 LTS to Java 21 LTS (tooling/plugin updates and separate feature adoption).
- `javax-to-jakarta`: Migrate moved Java EE `javax.*` packages to `jakarta.*` without altering JDK `javax.*` APIs.
- `spring-boot-2-to-3`: Upgrade Spring Boot 2.7 to 3.x (Spring Security 6, Jakarta EE, with EOL pointer to 4.1/4.2).
- `junit-4-to-5`: Migrate JUnit 4 to JUnit 5 incrementally using `junit-vintage-engine`.
- `log4j-1-to-2`: Replace EOL Log4j 1.x with Log4j 2 and `log4j-1.2-api` bridge.
- `dotnet-framework-to-dotnet-10`: Port `.NET Framework 4.x` to `.NET 10` LTS (noting `.NET 8`/`9` EOL `2026-11-10`).
- `ef6-to-ef-core`: Migrate Entity Framework 6 to EF Core with query-parity and migration baselining.
- `aspnet-mvc-to-core`: Strangler-fig migration from classic `System.Web` ASP.NET MVC/Web API to ASP.NET Core.
- `newtonsoft-json-to-system-text-json`: Replace `Newtonsoft.Json` with `System.Text.Json` behind golden JSON snapshots.
- `expand-and-contract-schema-migration`: Zero-downtime expand, dual-write/backfill, cutover, and contract schema workflow.
- `mysql-5-7-to-8-4`: Upgrade EOL MySQL `5.7`/`8.0` to `8.4` LTS (via `8.0`) with Upgrade Checker and auth-plugin checks.
- `postgresql-major-upgrade`: Major-version PostgreSQL upgrade toward `17+` with `pg_upgrade --check` and post-upgrade `ANALYZE`.
- `gopath-dep-to-go-modules`: Migrate `GOPATH` / `dep` / `glide` projects to Go Modules (`go.mod`, `go.sum`).
- `io-ioutil-to-os-io`: Replace deprecated Go `1.16+` `io/ioutil` calls with `os` and `io`.
- `go-legacy-to-supported`: Upgrade EOL Go (`<=1.25`) to supported Go `1.26`/`1.27`.
- `gorilla-mux-to-stdlib-or-chi`: Replace `gorilla/mux` with Go `1.22+` `net/http.ServeMux` or `chi`.
- `rust-edition-2018-to-2021`: Upgrade Rust crates from edition `2018` to `2021` with `cargo fix --edition`.
- `rust-edition-2021-to-2024`: Upgrade Rust crates from edition `2021` to `2024` with `cargo fix --edition`.
- `async-std-to-tokio`: Migrate `async-std` runtime and async primitives to `Tokio`.
- `failure-to-thiserror-anyhow`: Replace deprecated `failure`/`error-chain` crates with `thiserror` and `anyhow`.
- `ruby-2-7-to-3-4`: Upgrade EOL Ruby `2.7`/`3.x` to supported Ruby `3.4` (keyword args and extracted gems).
- `rails-6-to-7`: Upgrade Rails `6.x` to `7.x` (Zeitwerk check and separate `load_defaults`).
- `rails-7-to-8`: Upgrade Rails `7.2` to supported Rails `8.1` (separate from Solid/Propshaft changes).
- `javascript-to-typescript`: Incremental JS→TS adoption via `allowJs` and leaf-first conversion.
- `tslint-to-eslint`: Replace deprecated TSLint with ESLint and `typescript-eslint`.
- `tsconfig-strict-mode`: Enable TypeScript `strict` flags one PR at a time.
- `pydantic-1-to-2`: Upgrade Pydantic v1 models, validators, and config to v2.
- `setup-py-to-pyproject-toml`: Move legacy `setup.py`/`setup.cfg` packaging metadata to PEP 621 `pyproject.toml`.
- `flask-1-to-3`: Upgrade Flask `1.x`/`2.x` to `3.x` via `2.3.x` deprecation cleanup.
- `unittest-to-pytest`: Adopt `pytest` incrementally on existing `unittest.TestCase` suites.
- `phpunit-9-to-11`: Upgrade PHPUnit `9` → `10` → `11` with XML migration and PHP 8 attributes.
- `php-8-3-to-8-4`: Upgrade PHP `8.3` to `8.4`, clearing implicitly nullable parameter deprecations.
- `laravel-11-to-13`: Continue from EOL Laravel `11` through `12` to supported Laravel `13`.
- `eslint-8-to-9-flat-config`: Migrate ESLint `8` `.eslintrc` configs to ESLint `9` flat config.
- `jest-to-vitest`: Move Jest test suites to Vitest incrementally with test-count parity checks.
- `autotools-make-to-cmake`: Move legacy C `Makefile`/Autotools builds to CMake incrementally while preserving compiler flags and tests.
- `cpp11-to-cpp17`: Upgrade C++11/C++14 codebases to C++17 cleanly by auditing removed legacy constructs.
- `perl-modernization-strict-warnings`: Stabilize legacy Perl 5 scripts with `strict`, `warnings`, lexical filehandles, and CPAN hygiene.
- `objc-to-swift-interop`: Migrate Objective-C classes to Swift incrementally via bridging headers and nullability annotations.
- `dart-2-to-3-null-safety`: Upgrade legacy Dart/Flutter 2 projects to Dart 3 sound null safety.
- `vbnet-framework-to-dotnet-10`: Port legacy VB.NET (`.NET Framework 4.x`) `.vbproj` projects to SDK-style `.NET 10` LTS.
- `dual-run-verification`: Run old and new implementations side by side on identical inputs with explicit nondeterminism tolerance rules.
- `c99-to-rust` *(draft)*: First cross-language port recipe (`kind: port`, `strategy: strangler-fig-ffi`, `boundary: ffi`, `oracle: cli-golden-master`) under `recipes/c/language/c99-to-rust.md`, plus optional `kind`/`port` fields in `recipe.schema.json`, `recipe-index.schema.json`, and `recipeTypes.ts`. Ships as `draft` (no Rust toolchain in CI) so `generate_port_plan(c -> rust)` honestly remains `profile-only heuristics`.
- `strangler-fig-migration` (updated): Deepened with pre-checks, port applicability (language/DB/UI), five-recipe chaining diagram, per-step validation gates/exit criteria, and live-verified Research URLs.
- `branch-by-abstraction` (updated): Deepened with pre-checks, port applicability, cross-links (`mysql-ext-to-pdo`, `request-to-undici`, `moment-to-temporal`), per-step gates, and live-verified Research URLs.
- `golden-master-approval-testing` (updated): Deepened as the stack-agnostic `T-001` bootstrap (`requiresTests: false`) with port applicability, scrubbing guidance, Feathers book reference, and live-verified Research URLs.
- `feature-flag-cutover` (updated): Deepened with fail-safe defaults, progressive rollout, kill-switch drill, mandatory retirement cleanup, port applicability, and live-verified Research URLs.

## [0.1.0] - 2026-12-30

### Added

- Publishable `@migratemate/mcp-server` package metadata (`version`, `engines`, `files`, `license`, `repository`, `publishConfig`), executable shebang in `dist/index.js`, package `README.md`, `LICENSE`, and `bundled/` asset packaging (`recipes`, `schemas`, `templates`) via `prepack`.
- Asset path resolution checking `bundled/` first inside installed packages, falling back to repo-root assets during local development.
- GitHub Actions provenance release workflow (`.github/workflows/release.yml`) for `v*.*.*` tags.
- 14 MCP tools: `analyze_repository`, `analyze_hotspots`, `map_dependencies`, `suggest_seams`, `refresh_recipes`, `search_recipes`, `get_recipe`, `recommend_recipes`, `generate_migration_plan`, `generate_report`, `update_ticket`, `verify_checkpoint`, `scaffold_skill`, and `submit_skill_pr`.
- Polyglot repository detection across 11 ecosystems, 40+ file languages, manifests, frameworks, test runners, CI providers, and Docker/Compose setups.
- Source code metric engine (`sqlConcatenation`, `unguardedRedirects`, redacted `hardcodedSecrets`, `xssSinks`, `deprecatedRuntimeApis`, `errorSuppression`, `webrootClutter`) and baseline-vs-current delta tracking in `.migratemate/`.
- Incremental `.migratemate/` project workspace (`report.md`, `migration-plan.md`, `findings.md`, `known-issues.md`, `tasks.md`, `tickets/`, `decisions.md`, `system-map.md`, `state.json`) with `T-001` test-first gates and audited user bypass recording.
- 45 bundled recipes/skills (`22` `general`, `18` `javascript` including `node-20-to-24` and EOL warnings on `node-12-to-18`/`node-14-to-20`, and `5` `php` including EOL warning for PHP 8.1/8.2).
- Warn-only recipe freshness guard (`pnpm check:freshness`, `verifiedAt` and `freshness` optional schema fields, `.github/workflows/recipe-freshness.yml`).
