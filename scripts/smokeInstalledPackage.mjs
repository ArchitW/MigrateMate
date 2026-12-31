import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const installedDir = process.argv[2];
if (!installedDir) {
  console.error("Usage: node scripts/smokeInstalledPackage.mjs <installed-temp-dir>");
  process.exit(1);
}

const resolvedInstallDir = path.resolve(installedDir);
const require = createRequire(import.meta.url);
const sdkClientPath = require.resolve("@modelcontextprotocol/sdk/client/index.js", {
  paths: [resolvedInstallDir]
});
const sdkStdioPath = require.resolve("@modelcontextprotocol/sdk/client/stdio.js", {
  paths: [resolvedInstallDir]
});

const { Client } = await import(pathToFileURL(sdkClientPath).href);
const { StdioClientTransport } = await import(pathToFileURL(sdkStdioPath).href);

const binPath = path.join(resolvedInstallDir, "node_modules", ".bin", "migratemate-mcp");
const emptyCacheDir = mkdtempSync(path.join(os.tmpdir(), "migratemate-smoke-cache-"));

const transport = new StdioClientTransport({
  command: binPath,
  args: [],
  env: {
    ...process.env,
    MIGRATEMATE_CACHE_DIR: emptyCacheDir,
    HTTP_PROXY: "http://127.0.0.1:9",
    HTTPS_PROXY: "http://127.0.0.1:9",
    NO_PROXY: ""
  }
});

const client = new Client({ name: "smoke-test", version: "0.0.0-smoke" }, { capabilities: {} });

try {
  await client.connect(transport);
  const installedPkg = JSON.parse(
    readFileSync(path.join(resolvedInstallDir, "node_modules", "@migratemate", "mcp-server", "package.json"), "utf8")
  );
  const serverInfo = client.getServerVersion();
  assert.equal(
    serverInfo?.version,
    installedPkg.version,
    `Expected initialize serverInfo.version (${serverInfo?.version}) === package.json version (${installedPkg.version})`
  );

  const toolsResult = await client.listTools();
  const toolNames = toolsResult.tools.map((t) => t.name).sort();
  assert.equal(toolNames.length, 18, `Expected 18 tools, got ${toolNames.length}: ${toolNames.join(", ")}`);
  assert.ok(toolNames.includes("doctor"), `Expected doctor in ${toolNames.join(", ")}`);
  assert.ok(toolNames.includes("capture_golden_master"), `Expected capture_golden_master in ${toolNames.join(", ")}`);
  assert.ok(toolNames.includes("verify_equivalence"), `Expected verify_equivalence in ${toolNames.join(", ")}`);
  assert.ok(toolNames.includes("generate_port_plan"), `Expected generate_port_plan in ${toolNames.join(", ")}`);
  for (const tool of toolsResult.tools) {
    for (const key of ["title", "readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"]) {
      assert.ok(tool.annotations && key in tool.annotations, `Missing annotation ${key} on ${tool.name}`);
    }
  }

  const resourcesResult = await client.listResources();
  const matrixResource = resourcesResult.resources.find((r) => r.uri === "migratemate://support-matrix");
  assert.ok(matrixResource, "Expected migratemate://support-matrix in resources/list");
  const matrixRead = await client.readResource({ uri: "migratemate://support-matrix" });
  const matrixJson = JSON.parse(matrixRead.contents[0].text);
  assert.equal(matrixJson.schemaVersion, "1");
  assert.ok(matrixJson.totalProfiles >= 16, `Expected >=16 profiles, got ${matrixJson.totalProfiles}`);

  const searchResult = await client.callTool({
    name: "search_recipes",
    arguments: { ecosystem: "javascript", category: "runtime" }
  });
  const searchPayload = JSON.parse(searchResult.content[0].text);
  const runtimeIds = searchPayload.matches.map((entry) => entry.id);
  assert.ok(runtimeIds.includes("node-20-to-24"), `Expected node-20-to-24 in ${JSON.stringify(runtimeIds)}`);

  const getResult = await client.callTool({
    name: "get_recipe",
    arguments: { ecosystem: "javascript", id: "node-20-to-24" }
  });
  const recipePayload = JSON.parse(getResult.content[0].text);
  assert.equal(recipePayload.id, "node-20-to-24");
  assert.ok(recipePayload.content.includes("OpenSSL 3.5"), "Expected bundled markdown content for node-20-to-24");

  const doctorResult = await client.callTool({
    name: "doctor",
    arguments: {}
  });
  const doctorPayload = JSON.parse(doctorResult.content[0].text);
  assert.ok(["ok", "warn"].includes(doctorPayload.status), `Expected doctor ok|warn, got ${doctorPayload.status}`);
  const serverVersionCheck = doctorPayload.checks.find((c) => c.id === "server-version");
  const bundledAssetsCheck = doctorPayload.checks.find((c) => c.id === "bundled-assets");
  assert.equal(serverVersionCheck?.status, "ok", JSON.stringify(serverVersionCheck));
  assert.ok(
    serverVersionCheck?.detail.includes(`${installedPkg.name}@${installedPkg.version}`),
    `Expected doctor server-version (${serverVersionCheck?.detail}) to match ${installedPkg.name}@${installedPkg.version}`
  );
  assert.equal(bundledAssetsCheck?.status, "ok", JSON.stringify(bundledAssetsCheck));

  console.log(
    JSON.stringify(
      {
        status: "ok",
        binPath,
        version: installedPkg.version,
        serverInfoVersion: serverInfo?.version,
        doctorVersionDetail: serverVersionCheck?.detail,
        toolCount: toolNames.length,
        runtimeRecipeIds: runtimeIds,
        fetchedRecipeId: recipePayload.id,
        contentLength: recipePayload.content.length,
        cached: recipePayload.cached,
        doctorStatus: doctorPayload.status,
        doctorSummary: doctorPayload.summary
      },
      null,
      2
    )
  );
} finally {
  await client.close();
  rmSync(emptyCacheDir, { recursive: true, force: true });
}
