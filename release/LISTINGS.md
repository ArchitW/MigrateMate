# Directory Listing Kit (`@migratemate/mcp-server` `0.1.0`)

Prepared `2026-12-31`. Do **not** submit any listing until `@migratemate/mcp-server@0.1.0` is published on npm and `npx -y @migratemate/mcp-server` works from a clean directory.

## Shared Listing Copy

- **Display name:** MigrateMate
- **Package:** `@migratemate/mcp-server` (`0.1.0`)
- **Registry name:** `io.github.ArchitW/migratemate`
- **Repository:** `https://github.com/ArchitW/MigrateMate` (package subfolder: `packages/mcp-server`)
- **License:** MIT
- **Transport:** `stdio` only (local Node.js `>=22`)
- **Optional env:** `GITHUB_TOKEN` (only required for consent-gated `submit_skill_pr`)
- **Tagline (<= 60 chars):** Incremental, evidence-driven legacy codebase modernization.
- **Short description (<= 100 chars):** Incremental, evidence-driven legacy codebase modernization over stdio (18 tools, 1 resource).
- **Capabilities:** `18` annotated MCP tools, `1` static derived resource (`migratemate://support-matrix`), `16` ecosystem profiles, `109` bundled migration recipes across `16` ecosystems, verified `c99-to-rust` port pair. (No MCP `prompts` declared.)

## 1. Official MCP Registry (`registry.modelcontextprotocol.io`)

- **Verified live (`2026-12-31`):**
  - Manifest: [`server.json`](../server.json) validated against `https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json`.
  - Ownership verification: `packages/mcp-server/package.json` includes `"mcpName": "io.github.ArchitW/migratemate"` (case-sensitive match to GitHub handle `ArchitW`).
  - Submission CLI: `mcp-publisher validate`, `mcp-publisher login github`, `mcp-publisher publish`.
  - Registry verifies that the published npm package exists and matches `mcpName` — **publish npm first**.

## 2. Smithery

- **Verified live (`2026-12-31`):**
  - Uses a root `smithery.yaml` manifest (`startCommand.type: stdio`, optional `configSchema`) and/or `smithery mcp publish <repo-url> -n <org>/<name>`.
  - Relies on a published public npm package, semantic versioning, and structured `README.md` with Tools and Installation sections.
- **Unverifiable — check at submission time:**
  - Exact current Smithery CLI flags, authentication flow, and whether Smithery automatically imports from `server.json` without a separate `smithery.yaml`.
  - Do not commit an untested `smithery.yaml` until verifying against Smithery's live docs at submission time.

## 3. Glama (`glama.ai`)

- **Verified live (`2026-12-31`):**
  - GitHub OAuth ownership verification required.
  - Monorepo note: submit the package subfolder URL (`https://github.com/ArchitW/MigrateMate/tree/main/packages/mcp-server`) rather than only the repo root, or verify how Glama indexes the package `README.md`.
  - Required form fields: server name (`MigrateMate`), description (20–2,000 chars), private maintainer contact email, transport (`local` / `stdio`), GitHub URL / install command (`npx -y @migratemate/mcp-server`).
  - Optional recommended fields: tagline (`<= 60` chars), key features (3–8 action bullets), categories, square HTTPS logo, homepage URL (`https://github.com/ArchitW/MigrateMate#readme`).
  - Glama may run automated sandboxed inspection/builds (Dockerfile inferred if absent).
- **Unverifiable — check at submission time:**
  - Exact submission form URL/fields and whether a custom `Dockerfile` is needed for `packages/mcp-server` (monorepo `bundled/` assets require `prepack` or `preparePackageAssets.mjs` if built from source instead of npm).

## 4. `mcp.so`

- **Verified live (`2026-12-31`):**
  - Automatically inspects public GitHub repositories to pull installation commands, configuration snippets, and descriptions from `README.md`.
  - Ensure the post-release `README.md` patch (`npx -y @migratemate/mcp-server`) is merged on `main` before submitting.
- **Unverifiable — check at submission time:**
  - Exact submission form fields, review SLA, and badge/logo requirements on `mcp.so`.
