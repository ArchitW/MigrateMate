---
id: T-053
title: Create README.md with installation and usage instructions
epic: E6
description: |
  Create the project README with overview, installation, MCP client configuration, and usage examples.
dependencies: [T-001]
priority: P1
source:
  - 05-core-design.md §21 (Short README Draft)
  - 04-architecture.md §20 (MCP Client Configuration Example)
  - 03-tdd.md §20 (MCP Client Configuration Example)
  - 02-prd.md NFR-007 (Open Source Friendliness)
status: done
acceptance_criteria:
  - README.md at root
  - Includes: project description, features, philosophy (from 05-core-design.md §21)
  - Installation: `npx -y @migratemate/mcp-server` or local build
  - MCP client config examples for Claude Desktop, Cursor, VS Code
  - Usage example: "Analyze this repo and help me migrate it safely"
  - Links to CONTRIBUTING.md, LICENSE
  - Badges: npm version, license, tests
---

## Implementation Notes

MCP config from 04-architecture.md §20:
```json
{
  "mcpServers": {
    "migratemate": {
      "command": "npx",
      "args": ["-y", "@migratemate/mcp-server"]
    }
  }
}
```