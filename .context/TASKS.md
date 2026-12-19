# Tasks

## Active
### T-012: Implement RecipeCache class for local cache management
- [ ] Status: pending
- **Done when:** `RecipeCache` manages index, recipe, and metadata files under `~/.migratemate/cache/recipes/{ecosystem}/` with TTL checks and path safety.
- **Scope:** `packages/mcp-server/src/recipes/recipeCache.ts`, unit tests.

## Bugs
(none)

## Done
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
