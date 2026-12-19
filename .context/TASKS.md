# Tasks

## Active
(none - all backlog tickets complete)

## Bugs
(none)

## Done
### T-059: Make the MCP language-agnostic across ecosystems
- [x] Status: done
- **Evidence:** `src/ecosystems.ts` lists all recipe-schema ecosystems; `src/analyzers/types.ts` has generic `RepositoryAnalysis`; new `src/analyzers/generic/{manifestDetectors,genericDetectors,analyzeGenericRepo}.ts` and `src/analyzers/analyzeRepository.ts` detect PHP, Python, Go, Java, .NET, Ruby, Rust, JavaScript, and manifest-less repos; multi-ecosystem merge; `recommend_recipes` merges detected ecosystem indexes and returns warnings when an index is missing; `scaffold_skill` and `submit_skill_pr` support any ecosystem and create a new ecosystem index when missing; template uses `{{manifest}}` and `{{validationCommand}}`; default recipe source repo is `ArchitW/MigrateMate`; 10 new tests in `tests/unit/languageAgnostic.test.ts`; 31 files, 159 tests passed; build, lint, typecheck passed; live stdio dry run on a PHP composer project passed for analyze, recommend, scaffold, plan, and report.

### T-058: Add skill gap detection, universal skill template, scaffold_skill, and consent-based submit_skill_pr
- [x] Status: done
- **Evidence:** `templates/skill.md` universal template; `src/skills/{skillTemplate,skillGaps,skillTypes,skillValidation,skillPullRequest}.ts`; `recommend_recipes` returns `missingSkills`; new tools `scaffold_skill` and `submit_skill_pr` wired in `server.ts`/`schemas.ts`; live-research check requires a `## Research` section with a real URL and date; `submit_skill_pr` returns `consent_required` summary until `confirmed: true`; uses local git clone/branch/push over SSH and GitHub REST API with `GITHUB_TOKEN` (manual compare link fallback); 10 new unit tests in `tests/unit/skillTools.test.ts`; full suite 30 files, 149 tests passed; build, lint, typecheck, validate:recipes, validate:index passed.

### T-057: Add integration tests for all 7 MCP tools
- [x] Status: done
- **Evidence:** `tests/integration/tools.test.ts` covers all 7 tools with all 5 fixtures and mocked fetch; index.json extended to 13 official recipes; 7 integration tests passed; full suite 139 tests passed.

### T-056: Create GitHub Actions CI workflow
- [x] Status: done
- **Evidence:** `.github/workflows/ci.yml` has install, lint, typecheck, test, build, schema-validation, and recipe-index-validation jobs; `scripts/validateRecipes.ts` validates recipe frontmatter and index references; local validation, lint, typecheck, build, and tests passed.

### T-055: Create LICENSE file (MIT)
- [x] Status: done
- **Evidence:** `LICENSE` contains the standard MIT license text with copyright 2026 MigrateMate contributors; verified existing content.

### T-054: Create CONTRIBUTING.md with recipe contribution guide
- [x] Status: done
- **Evidence:** `CONTRIBUTING.md` includes contribution workflow, recipe PR checklist, code contribution guidelines, and issue reporting steps.

### T-053: Create README.md with installation and usage instructions
- [x] Status: done
- **Evidence:** `README.md` includes description, features, philosophy, installation, MCP client configs for Claude Desktop, Cursor, and VS Code, tool list, usage example, badges, and CONTRIBUTING/LICENSE links.

### T-052: Create official recipe: safe-migration-branching-strategy.md
- [x] Status: done
- **Evidence:** `recipes/javascript/practices/safe-migration-branching-strategy.md` created with schema-valid frontmatter, branching model, merge strategy, and rollback procedure; recipe validation tests passed.

### T-051: Create official recipe: migration-readiness-checklist.md
- [x] Status: done
- **Evidence:** `recipes/javascript/practices/migration-readiness-checklist.md` created with schema-valid frontmatter and checklist sections for tests, dependencies, runtime, CI/CD, team, and documentation; recipe validation tests passed.

### T-050: Create official recipe: known-issues-register.md
- [x] Status: done
- **Evidence:** `recipes/javascript/practices/known-issues-register.md` created with schema-valid frontmatter, template tables, and usage steps; recipe validation tests passed.

### T-049: Create official recipe: webpack-4-to-5.md
- [x] Status: done
- **Evidence:** `recipes/javascript/build-tools/webpack-4-to-5.md` created with schema-valid frontmatter, breaking changes, steps, validation, and rollback; recipe validation tests passed.

### T-048: Create official recipe: commonjs-to-esm.md
- [x] Status: done
- **Evidence:** `recipes/javascript/module-system/commonjs-to-esm.md` created with schema-valid frontmatter, pre-checks, migration steps, validation, and rollback; recipe validation tests passed.

### T-047: Create official recipe: upgrade-axios-0-to-1.md
- [x] Status: done
- **Evidence:** `recipes/javascript/libraries/upgrade-axios-0-to-1.md` created with schema-valid frontmatter, breaking changes, steps, validation, and rollback; recipe validation tests passed.

### T-046: Create official recipe: replace-node-sass-with-sass.md
- [x] Status: done
- **Evidence:** `recipes/javascript/libraries/replace-node-sass-with-sass.md` created with schema-valid frontmatter, pre-checks, steps, validation, and rollback; recipe validation tests passed.

### T-045: Create official recipe: replace-request-with-fetch.md
- [x] Status: done
- **Evidence:** `recipes/javascript/libraries/replace-request-with-fetch.md` created with schema-valid frontmatter, replacement steps, validation, and rollback; recipe validation tests passed.

### T-044: Create official recipe: jest-26-to-29.md
- [x] Status: done
- **Evidence:** `recipes/javascript/testing/jest-26-to-29.md` created with schema-valid frontmatter, breaking changes, validation, and rollback; recipe validation tests passed.

### T-043: Create official recipe: add-test-coverage-reporting.md
- [x] Status: done
- **Evidence:** `recipes/javascript/testing/add-test-coverage-reporting.md` created with schema-valid frontmatter and all required sections; recipe validation tests passed.

### T-042: Create official recipe: add-characterization-tests.md
- [x] Status: done
- **Evidence:** `recipes/javascript/testing/add-characterization-tests.md` created with schema-valid frontmatter and the example content sections; recipe validation tests passed.

### T-041: Create official recipe: node-14-to-20.md
- [x] Status: done
- **Evidence:** `recipes/javascript/runtime/node-14-to-20.md` created with schema-valid frontmatter and all required sections; recipe validation tests passed.

### T-040: Create official recipe: node-12-to-18.md
- [x] Status: done
- **Evidence:** `recipes/javascript/runtime/node-12-to-18.md` created with schema-valid frontmatter, 11 migration steps, and all required sections; recipe validation tests passed.

### T-039: Implement generate_report MCP tool
- [x] Status: done
- **Evidence:** `generateReport.ts` runs analysis, recommendations, planning, report generation, and safe writes; returns repoPath, outputPath, and files; wired in `server.ts`; 3 unit tests passed; package build passed.

### T-038: Implement safe report file writer
- [x] Status: done
- **Evidence:** `reports/reportWriter.ts` writes only under `<repoPath>/.migratemate`, blocks traversal, checks existing files before writing, and respects overwrite; 4 unit tests passed; package build passed.

### T-037: Implement report markdown generators (4 files)
- [x] Status: done
- **Evidence:** `reports/markdownReport.ts`, `migrationPlanMarkdown.ts`, `knownIssuesMarkdown.ts`, and `recommendedRecipesMarkdown.ts` produce valid Markdown with all required sections; 4 unit tests passed; package build passed.

### T-036: Implement generate_migration_plan MCP tool
- [x] Status: done
- **Evidence:** `generateMigrationPlan.ts` loads selected recipe documents or uses recommendations, returns JSON or Markdown, and is wired in `server.ts`; 3 unit tests passed; package build passed.

### T-035: Implement migration planner (migrationPlanner.ts)
- [x] Status: done
- **Evidence:** `generateMigrationPlan` creates ordered steps with safety baseline, preconditions, metadata validation/rollback, and final validation; 2 unit tests passed; package build passed.

### T-034: Implement planning types (PlannerInput, MigrationPlanOutput, MigrationPlanStep)
- [x] Status: done
- **Evidence:** `planning/types.ts` defines planner input, step types, and plan output; package build passed.

### T-033: Implement recommend_recipes MCP tool
- [x] Status: done
- **Evidence:** `recommendRecipes.ts` analyzes the repo, refreshes the index when requested or missing, and returns matched recommendations; wired in `server.ts`; 4 unit tests passed; package build passed.

### T-032: Implement recipe matcher core logic (recipeMatcher.ts)
- [x] Status: done
- **Evidence:** `matchRecipes` scores dependency/runtime/indicator/file/script/tag matches, computes confidence and priority, filters drafts/deprecated recipes, and sorts results; 2 unit tests passed; package build passed.

### T-031: Implement recommendation types (RecipeRecommendation, evidence)
- [x] Status: done
- **Evidence:** `recipes/recipeMatcherTypes.ts` defines recommendation priority, confidence, and recommendation types; package build passed.

### T-030: Implement analyze_repository MCP tool
- [x] Status: done
- **Evidence:** `analyzeRepository.ts` handler delegates to `analyzeJavaScriptRepo`; wired in `server.ts`; 2 unit tests passed; package build passed.

### T-029: Implement analyzeJavaScriptRepo orchestrator
- [x] Status: done
- **Evidence:** `analyzeJavaScriptRepo` coordinates all detectors, excludes scan directories, and returns full analysis; 4 unit tests passed; package build passed.

### T-028: Implement risk analyzer (riskAnalyzer.ts)
- [x] Status: done
- **Evidence:** `analyzeRisks` and `summarizeRisks` cover all risk dimensions; 4 unit tests passed; package build passed.

### T-027: Implement Docker detector (dockerDetector.ts)
- [x] Status: done
- **Evidence:** `detectDocker` detects Docker files and extracts Node base images including multi-stage builds; 4 unit tests passed; package build passed.

### T-026: Implement CI detector (ciDetector.ts)
- [x] Status: done
- **Evidence:** `detectCi` detects GitHub Actions workflows and extracts unique Node versions; 3 unit tests passed; package build passed.

### T-025: Implement build tool detector (buildToolDetector.ts)
- [x] Status: done
- **Evidence:** `detectBuildTools` detects tools from dependencies and config files; 3 unit tests passed; package build passed.

### T-024: Implement test detector (testDetector.ts)
- [x] Status: done
- **Evidence:** `detectTests` detects frameworks, scripts, files (depth-limited), coverage, and confidence; `glob` gained `maxDepth`; 6 unit tests passed; package build passed.

### T-023: Implement framework detector (frameworkDetector.ts)
- [x] Status: done
- **Evidence:** `detectFrameworks` maps dependencies to framework names; 4 unit tests passed; package build passed.

### T-022: Implement language detector (languageDetector.ts)
- [x] Status: done
- **Evidence:** `detectLanguages` checks package.json, js/ts files, tsconfig, and typescript dependency; 5 unit tests passed; package build passed.

### T-021: Implement runtime detector (runtimeDetector.ts)
- [x] Status: done
- **Evidence:** `detectRuntime` collects versions from engines, .nvmrc, .node-version, Dockerfile, and GitHub Actions with source labels; 4 unit tests passed; package build passed.

### T-020: Implement package manager detector (packageManagerDetector.ts)
- [x] Status: done
- **Evidence:** `detectPackageManager` and `detectPackageManagerInfo` use priority pnpm > yarn > npm > bun and report multiple lockfiles; 3 unit tests passed; package build passed.

### T-019: Implement package.json analyzer (packageJsonAnalyzer.ts)
- [x] Status: done
- **Evidence:** `readPackageJson` parses metadata, scripts, dependencies, and engines; throws `PACKAGE_JSON_NOT_FOUND` / `PACKAGE_JSON_INVALID` / `INVALID_REPO_PATH`; 5 unit tests passed; package build passed.

### T-018: Implement TypeScript types for repository analysis (types.ts)
- [x] Status: done
- **Evidence:** `analyzers/javascript/types.ts` defines all §8.1-8.6 types; package build passed.

### T-017: Implement get_recipe MCP tool
- [x] Status: done
- **Evidence:** `getRecipe.ts` reads cache or downloads via RecipeSource, parses frontmatter with gray-matter, and returns contract output; wired in `server.ts`; 4 unit tests passed; package build passed.

### T-016: Implement search_recipes MCP tool
- [x] Status: done
- **Evidence:** `searchRecipes.ts` tool handler loads/validates the index, delegates to `recipeSearch.ts`, and returns `{ matches }`; wired in `server.ts`; 3 unit tests passed; package build passed.

### T-015: Implement refresh_recipes MCP tool
- [x] Status: done
- **Evidence:** `refreshRecipes.ts` handler returns the contract output, supports force and source override, and falls back to stale cache with warning; wired in `server.ts`; 6 unit tests passed; package build passed.

### T-014: Implement recipe search functionality
- [x] Status: done
- **Evidence:** `recipeSearch.ts` exports `filterRecipes` and `searchRecipes`; filters by query/category/tags/risk/status, excludes drafts by default, sorts by relevance; 7 unit tests passed; package build passed.

### T-013: Implement RecipeIndex loading and validation
- [x] Status: done
- **Evidence:** `recipeIndex.ts` validates cached index with Ajv against `schemas/recipe-index.schema.json`, throws `RECIPE_INDEX_NOT_FOUND` / `RECIPE_INDEX_INVALID`, and exports `getRecipeEntry`/`listRecipes`; 4 unit tests passed; package build passed.

### T-012: Implement RecipeCache class for local cache management
- [x] Status: done
- **Evidence:** `RecipeCache` with index/metadata/recipe methods, TTL checks, force bypass, stale fallback, and path safety; 9 unit tests passed; package build passed.

### T-011: Implement RecipeSource interface and GitHubRecipeSource class
- [x] Status: done
- **Evidence:** `recipeSource.ts` and `githubRecipeSource.ts` added; 10 unit tests in `tests/unit/githubRecipeSource.test.ts` passed; package build passed.

### T-010: Implement utility modules (fs, paths, json, textSearch, errors, logger)
- [x] Status: done
- **Evidence:** six modules under `packages/mcp-server/src/utils/`; `server.ts` uses `toToolError`; 18 unit tests in `packages/mcp-server/tests/unit/utils.test.ts` passed; package build passed.

### T-009: Implement TypeScript types for recipes (recipeTypes.ts)
- [x] Status: done
- **Evidence:** `packages/mcp-server/src/recipes/recipeTypes.ts` exports all required types; build passed.

### T-008: Create initial recipe index (recipes/javascript/index.json)
- [x] Status: done
- **Evidence:** `recipes/javascript/index.json` created with both example entries; structural check against `schemas/recipe-index.schema.json` passed.

### T-007: Create recipe index schema JSON (schemas/recipe-index.schema.json)
- [x] Status: done
- **Evidence:** `schemas/recipe-index.schema.json` created from spec §4; node assertion check passed.

### T-006: Create recipe schema JSON (schemas/recipe.schema.json)
- [x] Status: done
- **Evidence:** `schemas/recipe.schema.json` created from spec §2; JSON parse check passed.

### T-005: Set up Vitest test configuration and fixture repository structure
- [x] Status: done
- **Evidence:** root `vitest.config.ts` with projects and coverage; `packages/mcp-server/vitest.config.ts` merges root config; 5 fixture repos under `packages/mcp-server/tests/fixtures/`; `pnpm test`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:coverage` ran and passed (with temporary probe tests, then removed).

### T-004: Implement Zod input validation schemas for all 7 MCP tools
- [x] Status: done
- **Evidence:** Zod schemas in `packages/mcp-server/src/tools/schemas.ts`; server validates tool input; build passed; stdio test shows `INVALID_INPUT` error with code, message, details.

## Backlog
(none)
