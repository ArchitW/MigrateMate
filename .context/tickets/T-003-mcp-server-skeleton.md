---
id: T-003
title: Implement MCP server skeleton with stdio transport and tool registration
epic: E1
description: |
  Create the MCP server entry point (index.ts) and server.ts that registers all 7 tools with the MCP SDK. Set up stdio transport and basic error handling.
dependencies: [T-002]
priority: P0
source:
  - 04-architecture.md §6.1 (MCP Tool Layer), §8 (Runtime Deployment Architecture), §31 (Acceptance Criteria)
  - 03-tdd.md §6.1 (Server Startup), §6.2 (Tool Execution Principles)
  - 06-recipe-schema-tools.md §5 (MCP Tool Contracts)
status: done
acceptance_criteria:
  - packages/mcp-server/src/index.ts exports server startup
  - packages/mcp-server/src/server.ts creates MCP server with stdio transport
  - All 7 tools registered: analyze_repository, refresh_recipes, search_recipes, get_recipe, recommend_recipes, generate_migration_plan, generate_report
  - Server starts with `node dist/index.js` or `npx migratemate-mcp`
  - Tools return structured JSON (not plain text) - per PRD NFR
  - Error handling converts internal errors to MCP-friendly responses
  - Logs go to stderr (not stdout) to avoid interfering with MCP protocol
---

## Implementation Notes

MCP SDK usage pattern:
```typescript
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const server = new Server({ name: "migratemate", version: "0.1.0" }, { capabilities: { tools: {} } });
// Register tools with server.setRequestHandler(CallToolRequestSchema, ...)
const transport = new StdioServerTransport();
await server.connect(transport);
```

Tool handlers should be thin - delegate to domain services (04-architecture.md §10).