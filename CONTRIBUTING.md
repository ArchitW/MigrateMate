# Contributing to MigrateMate

Thank you for your interest in MigrateMate. This guide explains how to contribute recipes, code, and issue reports.

## How to Contribute

You can help in these ways:

- Add a new migration recipe.
- Update an existing recipe.
- Add framework-specific notes or validation commands.
- Report bugs and unclear error messages.
- Improve the MCP server tools, analyzers, or tests.

Open an issue first for large changes so the design can be discussed before you write code.

## Recipe Contribution Workflow

1. Contributor adds a Markdown recipe under `recipes/<ecosystem>/<category>/`.
2. Contributor updates `recipes/<ecosystem>/index.json` with the recipe metadata.
3. CI validates the frontmatter against `schemas/recipe.schema.json` and checks the index schema.
4. Maintainer reviews the recipe for migration safety and clarity.
5. Maintainer merges the pull request.
6. MCP users refresh recipes with `refresh_recipes` to get the new file.

Recipe frontmatter must match `schemas/recipe.schema.json`. Required fields are `id`, `title`, `description`, `ecosystem`, `category`, `risk`, `status`, `requiresTests`, and `tags`. See [recipes/README.md](recipes/README.md) for the optional `verifiedAt`/`freshness` convention and local freshness check.

Recipe body sections should include:

- Summary
- When to Use or Purpose
- Pre-checks
- Risks or Breaking Changes
- Migration Steps
- Validation
- Rollback

## Recipe PR Checklist

Copy this checklist into your pull request:

- [ ] Recipe has frontmatter
- [ ] Recipe includes summary
- [ ] Recipe includes pre-checks
- [ ] Recipe includes migration steps
- [ ] Recipe includes validation
- [ ] Recipe includes rollback notes
- [ ] Recipe avoids unsafe automatic changes
- [ ] Recipe is ecosystem-specific

Also confirm:

- [ ] The recipe ID is unique and uses kebab-case.
- [ ] The index entry path matches the Markdown file path.
- [ ] The frontmatter passes schema validation.
- [ ] The recipe explains risks and does not promise unsafe automatic rewrites.

### Recipe Freshness

Runtime recipes use the optional `verifiedAt` and `freshness` frontmatter fields documented in [recipes/README.md](recipes/README.md).

When you refresh a stale or EOL-targeting recipe:

1. Verify current release dates, EOL dates, and breaking changes against official sources.
2. Update the `## Research` section check dates and frontmatter `verifiedAt` together (quoted as `"YYYY-MM-DD"`).
3. Run `pnpm validate:recipes && pnpm validate:index && pnpm check:freshness`.

### Good First Recipe

1. Pick an open recipe-request issue.
2. Copy [templates/skill.md](templates/skill.md) into `recipes/<ecosystem>/<category>/`.
3. Keep each recipe to a single version hop.
4. Add real official source URLs and check dates under `## Research`.
5. Run `pnpm validate:recipes`, `pnpm validate:index`, and `pnpm check:freshness`.

## Code Contributions

### Dev Setup

- Node.js `>= 22` (matches `engines.node` in `packages/mcp-server/package.json`).
- `pnpm` (`12.30.1` in CI).

```bash
git clone https://github.com/ArchitW/MigrateMate.git
cd MigrateMate
pnpm install
pnpm build
pnpm test
pnpm validate:recipes
pnpm validate:index
pnpm check:freshness
```

Maintainer commits sometimes use internal `T-xxx` ticket prefixes. Contributors must not invent ticket IDs; reference the GitHub issue number instead.

- Use TypeScript with strict settings.
- Keep changes small and focused, with one pull request per logical change.
- Add or update unit tests for changed behavior.
- Run the build and tests before you open a pull request:

```bash
pnpm --filter @migratemate/mcp-server build
pnpm test
```

- Follow the project style and keep functions small and clear.
- Do not commit secrets, local cache files, or `.context` files that are ignored.
- Keep MCP tool errors actionable and use the standard error code shape.

## Issue Reporting

Include these details in a bug report:

- A short description of the problem.
- The tool name and input used.
- The expected result and the actual result.
- The error code and message, without secrets or private source code.
- The operating system, Node.js version, and MigrateMate version.

For recipe issues, include the recipe ID and the repository signals that should match it.

## Security and Conduct

- Report security vulnerabilities according to [SECURITY.md](SECURITY.md). Do not open public issues for security bugs.
- All participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
