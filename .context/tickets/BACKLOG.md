# MigrateMate Ticket Backlog

Tickets ordered by build dependency (epic order, then dependency order within epic).

## Epic E1: Project Bootstrap (5 tickets)

| ID | Title | Dependencies | Priority | Status |
|----|-------|--------------|----------|--------|
| T-001 | Create monorepo structure with package.json, pnpm-workspace.yaml, tsconfig.base.json | [] | P0 | done |
| T-002 | Create @migratemate/mcp-server package with package.json, tsconfig.json, src structure | [T-001] | P0 | done |
| T-003 | Implement MCP server skeleton with stdio transport and tool registration | [T-002] | P0 | done |
| T-004 | Implement Zod input validation schemas for all 7 MCP tools | [T-003] | P0 | done |
| T-005 | Set up Vitest test configuration and fixture repository structure | [T-001] | P0 | done |

## Epic E2: Recipe System (11 tickets)

| ID | Title | Dependencies | Priority | Status |
|----|-------|--------------|----------|--------|
| T-006 | Create recipe schema JSON (schemas/recipe.schema.json) | [T-001] | P0 | done |
| T-007 | Create recipe index schema JSON (schemas/recipe-index.schema.json) | [T-001] | P0 | done |
| T-008 | Create initial recipe index (recipes/javascript/index.json) | [T-006, T-007] | P0 | done |
| T-009 | Implement TypeScript types for recipes (recipeTypes.ts) | [T-002] | P0 | done |
| T-010 | Implement utility modules (fs, paths, json, textSearch, errors, logger) | [T-002] | P0 | done |
| T-011 | Implement RecipeSource interface and GitHubRecipeSource class | [T-009, T-010] | P0 | done |
| T-012 | Implement RecipeCache class for local cache management | [T-009, T-010, T-011] | P0 | done |
| T-013 | Implement RecipeIndex loading and validation | [T-007, T-009, T-012] | P0 | done |
| T-014 | Implement recipe search functionality | [T-013] | P0 | done |
| T-015 | Implement refresh_recipes MCP tool | [T-003, T-004, T-011, T-012, T-013] | P0 | done |
| T-016 | Implement search_recipes MCP tool | [T-003, T-004, T-014] | P0 | done |
| T-017 | Implement get_recipe MCP tool | [T-003, T-004, T-011, T-012, T-013] | P0 | done |

## Epic E3: Repository Analyzer (13 tickets)

| ID | Title | Dependencies | Priority | Status |
|----|-------|--------------|----------|--------|
| T-018 | Implement TypeScript types for repository analysis (types.ts) | [T-002] | P0 | done |
| T-019 | Implement package.json analyzer | [T-010, T-018] | P0 | done |
| T-020 | Implement package manager detector | [T-010, T-018] | P0 | done |
| T-021 | Implement runtime detector | [T-010, T-018, T-019] | P0 | done |
| T-022 | Implement language detector | [T-010, T-018, T-019] | P0 | done |
| T-023 | Implement framework detector | [T-018, T-019] | P0 | done |
| T-024 | Implement test detector | [T-010, T-018, T-019] | P0 | done |
| T-025 | Implement build tool detector | [T-018, T-019] | P0 | done |
| T-026 | Implement CI detector | [T-010, T-018] | P0 | done |
| T-027 | Implement Docker detector | [T-010, T-018] | P0 | done |
| T-028 | Implement risk analyzer | [T-018, T-019, T-020, T-021, T-022, T-023, T-024, T-025, T-026, T-027] | P0 | done |
| T-029 | Implement analyzeJavaScriptRepo orchestrator | [T-018, T-019, T-020, T-021, T-022, T-023, T-024, T-025, T-026, T-027, T-028] | P0 | done |
| T-030 | Implement analyze_repository MCP tool | [T-003, T-004, T-029] | P0 | done |

## Epic E4: Recommendation Engine (3 tickets)

| ID | Title | Dependencies | Priority | Status |
|----|-------|--------------|----------|--------|
| T-031 | Implement recommendation types (RecipeRecommendation, evidence) | [T-009, T-018] | P0 | done |
| T-032 | Implement recipe matcher core logic (recipeMatcher.ts) | [T-013, T-018, T-031] | P0 | done |
| T-033 | Implement recommend_recipes MCP tool | [T-003, T-004, T-029, T-013, T-032] | P0 | done |

## Epic E5: Plan & Report Generation (6 tickets)

| ID | Title | Dependencies | Priority | Status |
|----|-------|--------------|----------|--------|
| T-034 | Implement planning types (PlannerInput, MigrationPlanOutput, MigrationPlanStep) | [T-018, T-031] | P0 | done |
| T-035 | Implement migration planner (migrationPlanner.ts) | [T-013, T-018, T-031, T-034] | P0 | done |
| T-036 | Implement generate_migration_plan MCP tool | [T-003, T-004, T-029, T-013, T-032, T-035] | P0 | done |
| T-037 | Implement report markdown generators (4 files) | [T-018, T-031, T-034] | P0 | done |
| T-038 | Implement safe report file writer | [T-010, T-037] | P0 | done |
| T-039 | Implement generate_report MCP tool | [T-003, T-004, T-029, T-032, T-035, T-037, T-038] | P0 | done |

## Epic E6: Recipes & Documentation (18 tickets)

| ID | Title | Dependencies | Priority | Status |
|----|-------|--------------|----------|--------|
| T-040 | Create official recipe: node-12-to-18.md | [T-006, T-008] | P0 | done |
| T-041 | Create official recipe: node-14-to-20.md | [T-006, T-008] | P0 | done |
| T-042 | Create official recipe: add-characterization-tests.md | [T-006, T-008] | P0 | done |
| T-043 | Create official recipe: add-test-coverage-reporting.md | [T-006, T-008] | P0 | done |
| T-044 | Create official recipe: jest-26-to-29.md | [T-006, T-008] | P0 | done |
| T-045 | Create official recipe: replace-request-with-fetch.md | [T-006, T-008] | P0 | done |
| T-046 | Create official recipe: replace-node-sass-with-sass.md | [T-006, T-008] | P0 | done |
| T-047 | Create official recipe: upgrade-axios-0-to-1.md | [T-006, T-008] | P0 | done |
| T-048 | Create official recipe: commonjs-to-esm.md | [T-006, T-008] | P0 | done |
| T-049 | Create official recipe: webpack-4-to-5.md | [T-006, T-008] | P0 | done |
| T-050 | Create official recipe: known-issues-register.md | [T-006, T-008] | P0 | done |
| T-051 | Create official recipe: migration-readiness-checklist.md | [T-006, T-008] | P0 | done |
| T-052 | Create official recipe: safe-migration-branching-strategy.md | [T-006, T-008] | P0 | done |
| T-053 | Create README.md with installation and usage instructions | [T-001] | P1 | done |
| T-054 | Create CONTRIBUTING.md with recipe contribution guide | [T-001] | P1 | done |
| T-055 | Create LICENSE file (MIT) | [T-001] | P1 | done |
| T-056 | Create GitHub Actions CI workflow | [T-001, T-005] | P1 | done |
| T-057 | Add integration tests for all 7 MCP tools | [T-005, T-015, T-016, T-017, T-030, T-033, T-036, T-039] | P0 | done |
| T-058 | Add skill gap detection, universal skill template, scaffold_skill, and consent-based submit_skill_pr | [T-032, T-033] | P1 | done |
| T-059 | Make the MCP language-agnostic across ecosystems | [T-018, T-030, T-058] | P1 | done |

---

## Summary

- **Total tickets:** 59
- **P0 (Must have for v0.1):** 54
- **P1 (Should have for v0.1):** 5
- **Blocked by open questions:** 0 (all open questions documented but don't block implementation)

## Open Questions Reference

| ID | Question | Ticket Impact |
|----|----------|---------------|
| Q1 | CLI alongside MCP server? | None (deferred) |
| Q2 | Exact cache TTL default? | T-012 (use 24h default, configurable) |
| Q3 | recipe.index.schema.json strictness? | T-007 (allow subset via additionalProperties) |
| Q4 | packageDevDependencies matching? | T-032 (implement per spec) |
| Q5 | Multiple recipe sources in v0.1? | T-011, T-015 (support single, config allows array) |
| Q6 | Performance targets? | T-029 (benchmark after implementation) |
| Q7 | Recipes: main repo vs separate? | T-040-052 (main repo per 05-core-design decision) |
| Q8 | Index: manual vs auto-generated? | T-008 (manual for alpha) |
| Q9 | License? | T-055 (MIT per PRD decision) |
| Q10 | Custom recipe sources in v0.1? | T-015 (support via source override) |
| Q11 | JSON output in .migratemate? | T-039 (Markdown only for v0.1) |
| Q12 | Monorepo support? | T-029 (basic detection only) |
| Q13 | Bun detection? | T-020 (include if simple) |
| Q14 | Deprecated pkg knowledge location? | T-028, T-032 (in recipes, not hardcoded) |
| Q15 | cross-repo-intelligence? | None (post-v0.1) |

---

## Contradictions Reference

| ID | Contradiction | Resolution |
|----|---------------|------------|
| C1 | 6 vs 9 analyzer files | Use 9 (T-019 through T-027) |
| C2 | Binary name unspecified | Use `migratemate-mcp` (T-002, T-003) |
| C3 | docs/ARCHITECTURE.md vs 04-architecture.md | Use numbered series |
| C4 | recipeClient.ts vs split modules | Use split modules (T-011 through T-014) |