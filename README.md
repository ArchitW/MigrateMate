# MigrateMate

[![npm version](https://img.shields.io/npm/v/@migratemate/mcp-server.svg)](https://www.npmjs.com/package/@migratemate/mcp-server)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Tests](https://github.com/ArchitW/MigrateMate/actions/workflows/ci.yml/badge.svg)](https://github.com/ArchitW/MigrateMate/actions/workflows/ci.yml)

MigrateMate is an open-source MCP server that helps developers safely migrate legacy codebases.

It analyzes your repository, detects the JavaScript stack, downloads community-maintained migration recipes, and generates a safe incremental migration plan.

## Features

- Analyze JavaScript and TypeScript repositories
- Detect package managers, frameworks, test tools, CI, and Docker setup
- Download migration recipes from GitHub
- Recommend recipes based on your codebase
- Generate migration readiness reports
- Create safe step-by-step migration plans
- Find dependencies with no skill yet and draft new skills from a universal template
- Open a pull request for a new skill after the user gives consent
- Encourage characterization tests before risky changes

## Philosophy

Legacy migration should be safe, incremental, and auditable.

MigrateMate does not blindly rewrite your application.
It helps you understand the current system, create safety nets, and migrate one step at a time.

## Installation

Run MigrateMate directly with `npx`:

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

Or build it locally from source:

```bash
pnpm install
pnpm --filter @migratemate/mcp-server build
```

Then point your MCP client at `packages/mcp-server/dist/index.js` with `node`.

## MCP Client Configuration

### Claude Desktop

Add this server to `claude_desktop_config.json`:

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

### Cursor

Add this server to `.cursor/mcp.json`:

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

### VS Code

Add this server to `.vscode/mcp.json`:

```json
{
  "servers": {
    "migratemate": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@migratemate/mcp-server"]
    }
  }
}
```

For a local build, replace the command with `node` and the args with the absolute path to `packages/mcp-server/dist/index.js`.

## Tools

MigrateMate exposes nine MCP tools:

- `analyze_repository`: Analyze a local JavaScript/TypeScript repository.
- `refresh_recipes`: Download and validate the latest recipe index.
- `search_recipes`: Search recipe metadata by text, tag, or category.
- `get_recipe`: Read the full Markdown for a recipe ID.
- `recommend_recipes`: Match recipes to repository analysis with evidence, and list dependencies with no covering skill in `missingSkills`.
- `generate_migration_plan`: Build an ordered migration plan from recipes.
- `generate_report`: Write Markdown reports under `<repoPath>/.migratemate`.
- `scaffold_skill`: Create a draft skill from `templates/skill.md` for a dependency that has no skill yet. It writes no files. The result tells the agent to do live research before writing the skill.
- `submit_skill_pr`: Validate a completed skill, push a new branch, and open a pull request on `ArchitW/MigrateMate` (override with `repo`). The first call returns a summary with status `consent_required`. The agent must show it to the user and call again with `confirmed: true` only after the user agrees. The skill must have a `## Research` section with at least one real source URL and a check date. It uses git over SSH, and reads `GITHUB_TOKEN` or `GH_TOKEN` to create the pull request.

## Usage

Ask your MCP client:

```text
Analyze this repo and help me migrate it safely.
```

Typical flow:

1. Call `analyze_repository` for the repository path.
2. Call `recommend_recipes` to get ranked recipes with evidence and a `missingSkills` list.
3. If a dependency has no skill, call `scaffold_skill`. Do live research with official sources, then fill the template.
4. Call `submit_skill_pr` with the completed Markdown. Show the consent summary to the user. Call again with `confirmed: true` only after the user agrees.
5. Call `generate_migration_plan` to create ordered steps.
6. Call `generate_report` to write the report, plan, known issues register, and recommendations.
7. Follow one plan step at a time and run the validation commands.

MigrateMate is read-only by default. `generate_report` writes files only under `<repoPath>/.migratemate`. `submit_skill_pr` pushes a branch and opens a pull request only after explicit user consent.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the recipe contribution guide and development setup.

## License

MIT. See [LICENSE](LICENSE).
