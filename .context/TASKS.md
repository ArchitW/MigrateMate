# Tasks

## Active
### T-006: Create recipe schema JSON (schemas/recipe.schema.json)
- [ ] Status: pending
- **Done when:** `schemas/recipe.schema.json` exists and matches the recipe schema v0.1 contract.
- **Scope:** `schemas/recipe.schema.json`.

## Bugs
(none)

## Done
### T-005: Set up Vitest test configuration and fixture repository structure
- [x] Status: done
- **Evidence:** root `vitest.config.ts` with projects and coverage; `packages/mcp-server/vitest.config.ts` merges root config; 5 fixture repos under `packages/mcp-server/tests/fixtures/`; `pnpm test`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:coverage` ran and passed (with temporary probe tests, then removed).

### T-004: Implement Zod input validation schemas for all 7 MCP tools
- [x] Status: done
- **Evidence:** Zod schemas in `packages/mcp-server/src/tools/schemas.ts`; server validates tool input; build passed; stdio test shows `INVALID_INPUT` error with code, message, details.

## Backlog
(none)
