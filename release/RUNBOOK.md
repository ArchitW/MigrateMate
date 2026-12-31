# `@migratemate/mcp-server` `0.1.0` Release Runbook

Prepared `2026-12-31`. Every step below is a **manual maintainer action**.

> **Date-slip note:** If you tag `v0.1.0` on a date other than `2026-12-31`, update the release date header in [`CHANGELOG.md`](../CHANGELOG.md) (`## [0.1.0] - YYYY-MM-DD`) before tagging.

> **Namespace-casing note:** `server.json` and `packages/mcp-server/package.json` (`mcpName`) use `io.github.ArchitW/migratemate` to match the exact GitHub username casing (`ArchitW`), because the official MCP Registry documents `io.github.<username>` as case-sensitive. Verify with `mcp-publisher validate` in step (f).

## Ordered Release Steps

### (a) Merge the Release-Prep PR
Merge `chore/release-0.1.0` into `main` after all CI checks pass.

### (b) Create the `@migratemate` npm Organization
Create the public npm organization `migratemate` at `https://www.npmjs.com/org/create` under your npm account.
- **If the `@migratemate` scope is unavailable, STOP and decide on a new scope first.** Do not silently rename the package during release.

### (c) Add the `NPM_TOKEN` GitHub Secret
Generate a **granular access token** on npmjs.com (per npm's 2026 policy; classic tokens are phased out):
- Scope: **only** `@migratemate/mcp-server` (or the `@migratemate` org for initial publish).
- Permission: **Read and write** (packages and scopes), with **bypass 2FA for automation** enabled only for this release token.
- Expiration: short-lived (for example `30`–`90` days max).
- Save it in GitHub repository **Settings → Secrets and variables → Actions → New repository secret** as `NPM_TOKEN`.

### (d) Push Tag `v0.1.0` (Triggers Provenance Publish)
Run locally from synced `main`:

```bash
git checkout main
git pull --ff-only
git tag -a v0.1.0 -m "v0.1.0"
git push origin v0.1.0
```

[`.github/workflows/release.yml`](../.github/workflows/release.yml) verifies `TAG_VERSION == packages/mcp-server/package.json version`, runs `pnpm install --frozen-lockfile`, `build`, `test`, `validate:recipes`, `validate:index`, packs and smoke-tests the tarball via `scripts/smokeInstalledPackage.mjs`, and runs `npm publish --provenance --access public`.

> **Warning:** `workflow_dispatch` skips the `Verify tag matches package version` step. Prefer pushing a `v*.*.*` tag.

### (e) Verify the Published npm Package
Wait for the workflow to succeed, then verify in a **clean temporary directory**:

```bash
npm view @migratemate/mcp-server version mcpName engines
TMP_DIR=$(mktemp -d)
cd "$TMP_DIR" && npx -y @migratemate/mcp-server --help || true
rm -rf "$TMP_DIR"
```

Also open `https://www.npmjs.com/package/@migratemate/mcp-server` and confirm the provenance badge appears.

### (f) Publish `server.json` to the Official MCP Registry
The registry verifies that `@migratemate/mcp-server` already exists on npm with matching `mcpName` — **complete step (e) first**. Only `ArchitW` can claim `io.github.ArchitW/*`.

```bash
# Install mcp-publisher per official docs, then:
mcp-publisher validate
mcp-publisher login github
mcp-publisher publish
curl "https://registry.modelcontextprotocol.io/v0/servers?search=migratemate"
```

### (g) Submit Directory Listings
Follow [`release/LISTINGS.md`](LISTINGS.md) for Smithery, Glama, and `mcp.so`. Do step (h) before submitting `mcp.so` so its README scraper sees `npx`-first instructions.

### (h) Apply the Post-Release `README.md` Patch
Do **not** apply this patch before `@migratemate/mcp-server@0.1.0` exists on npm. After step (e) passes, apply this exact patch on a small docs PR:

```diff
--- a/README.md
+++ b/README.md
@@ -51,21 +51,21 @@ MigrateMate does not blindly rewrite your application. It helps you understand d
 
 ## Installation
 
-Build and run MigrateMate locally from source (recommended today):
+Run MigrateMate directly with `npx` (recommended, requires Node.js `>=22`):
+
+```bash
+npx -y @migratemate/mcp-server
+```
+
+Or build and run locally from source:
 
 ```bash
 pnpm install
 pnpm --filter @migratemate/mcp-server build
 ```
 
 Then point your MCP client at the absolute path to `packages/mcp-server/dist/index.js` using `node`.
-
-Once published (npm release pending, `v0.1.0`), you will also be able to run MigrateMate directly with `npx`:
-
-```bash
-npx -y @migratemate/mcp-server
-```
 
 ## MCP Client Configuration
 
-### Claude Desktop / Cursor (Local Build)
+### Claude Desktop / Cursor (`npx`, Recommended)
 
 Add this server to `claude_desktop_config.json` or `.cursor/mcp.json`:
 
 ```json
 {
   "mcpServers": {
-    "migratemate": {
-      "command": "node",
-      "args": ["/absolute/path/to/MigrateMate/packages/mcp-server/dist/index.js"]
-    }
+    "migratemate": {
+      "command": "npx",
+      "args": ["-y", "@migratemate/mcp-server"]
+    }
   }
 }
 ```
 
-### Claude Desktop / Cursor (`npx` — npm release pending `v0.1.0`)
+### Claude Desktop / Cursor (Local Build)
 
 ```json
 {
   "mcpServers": {
-    "migratemate": {
-      "command": "npx",
-      "args": ["-y", "@migratemate/mcp-server"]
-    }
+    "migratemate": {
+      "command": "node",
+      "args": ["/absolute/path/to/MigrateMate/packages/mcp-server/dist/index.js"]
+    }
   }
 }
 ```
@@ -98,13 +98,11 @@ Add this server to `.vscode/mcp.json`:
   "servers": {
     "migratemate": {
       "type": "stdio",
-      "command": "node",
-      "args": ["/absolute/path/to/MigrateMate/packages/mcp-server/dist/index.js"]
+      "command": "npx",
+      "args": ["-y", "@migratemate/mcp-server"]
     }
   }
 }
 ```
-
-Once published (`v0.1.0`), replace `command` with `npx` and `args` with `["-y", "@migratemate/mcp-server"]`.
```

*(Note: `README.md` already contains the npm version badge on line 3: `[![npm version](https://img.shields.io/npm/v/@migratemate/mcp-server.svg)](https://www.npmjs.com/package/@migratemate/mcp-server)`.)*

### (i) Create the GitHub Release
Create a GitHub Release for tag `v0.1.0` copying the `## [0.1.0] - 2026-12-31` section from [`CHANGELOG.md`](../CHANGELOG.md) as the release notes.

### (j) Optional Follow-Up: Migrate to npm Trusted Publishing (OIDC)
Once the package exists on npm, configure **Trusted Publishing** under `https://www.npmjs.com/package/@migratemate/mcp-server/access`:
- Provider: GitHub Actions
- Owner: `ArchitW`
- Repository: `MigrateMate`
- Workflow: `release.yml`
Then remove the `NODE_AUTH_TOKEN` secret line from `.github/workflows/release.yml` and revoke the granular `NPM_TOKEN` from npmjs.com.
