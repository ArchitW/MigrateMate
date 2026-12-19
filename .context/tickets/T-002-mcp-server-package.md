---
id: T-002
title: Create @migratemate/mcp-server package with package.json, tsconfig.json, src structure
epic: E1
description: |
  Create the MCP server package with its own package.json, TypeScript config, and source directory structure. Define the binary entry point and dependencies.
dependencies: [T-001]
priority: P0
source:
  - 04-architecture.md §7.2 (MCP Server Package), §32 (Recommended Final Repo Layout)
  - 03-tdd.md §5 (Project Structure), §19 (Distribution)
  - 06-recipe-schema-tools.md §10 (First Implementation Modules)
status: done
acceptance_criteria:
  - packages/mcp-server/package.json with name "@migratemate/mcp-server", bin: { "migratemate-mcp": "dist/index.js" }
  - Dependencies: @modelcontextprotocol/sdk, zod, gray-matter, semver, minimatch
  - DevDependencies: typescript, tsx, vitest, @types/node
  - packages/mcp-server/tsconfig.json extending tsconfig.base.json
  - src/ directory with subdirectories: tools/, analyzers/, recipes/, reports/, utils/, config/, planning/
  - Build outputs to dist/
  - TypeScript compilation works with `pnpm --filter @migratemate/mcp-server build`
---

## Implementation Notes

Key dependencies from 03-tdd.md §4.4 and 04-architecture.md §6.1-6.10:
- @modelcontextprotocol/sdk: MCP protocol
- zod: input validation
- gray-matter: Markdown frontmatter parsing
- semver: version range matching
- minimatch: file pattern matching