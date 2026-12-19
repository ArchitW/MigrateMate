# Tasks

## Active
### T-016: Implement search_recipes MCP tool
- [ ] Status: pending
- **Done when:** `searchRecipes.ts` tool handler validates input, searches the cached index, and returns `{ matches }`.
- **Scope:** `packages/mcp-server/src/tools/searchRecipes.ts`, `server.ts` wiring, tests.

## Bugs
(none)

## Done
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
