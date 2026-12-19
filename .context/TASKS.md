# Tasks

## Active
### T-005: Set up Vitest test configuration and fixture repository structure
- [ ] Status: pending
- **Done when:** root and package vitest configs exist; 5 fixtures exist; test scripts run; coverage is configured.
- **Scope:** `vitest.config.ts`, `packages/mcp-server/vitest.config.ts`, `packages/mcp-server/tests/fixtures/*`, package scripts.

## Bugs
(none)

## Done
### T-004: Implement Zod input validation schemas for all 7 MCP tools
- [x] Status: done
- **Evidence:** Zod schemas in `packages/mcp-server/src/tools/schemas.ts`; server validates tool input; build passed; stdio test shows `INVALID_INPUT` error with code, message, details.

## Backlog
(none)
