# @migratemate/mcp-server

Open-source MCP server for incremental, evidence-driven legacy codebase modernization.

It analyzes repositories across ecosystems, measures source code risks and metric deltas, mines Git hotspots, maps internal file dependencies, suggests test seams, bundles migration recipes offline, and manages resumable `.migratemate/` workspaces.

## MCP Client Configuration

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

## Requirements

- Node.js `>=22`

## Source & Documentation

Full documentation, recipe contribution guidelines, and issue tracking live in the main repository:

https://github.com/ArchitW/MigrateMate

## License

MIT. See [LICENSE](LICENSE).
