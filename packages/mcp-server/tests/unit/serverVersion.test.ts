import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { createServer } from "../../src/server.js";
import { getServerVersion } from "../../src/utils/serverVersion.js";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const pkgJsonPath = path.resolve(testDir, "../../package.json");

describe("server version single-source (repo layout)", () => {
  it("matches package.json version across initialize serverInfo, getServerVersion(), and doctor", async () => {
    const pkg = JSON.parse(await readFile(pkgJsonPath, "utf8")) as { name: string; version: string };
    expect(getServerVersion()).toBe(pkg.version);

    const server = createServer();
    const client = new Client({ name: "version-test", version: "0.0.0-test" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
    try {
      const serverInfo = client.getServerVersion();
      expect(serverInfo?.version).toBe(pkg.version);

      const doctorRes = await client.callTool({ name: "doctor", arguments: {} });
      const content = doctorRes.content as Array<{ type: string; text: string }>;
      const payload = JSON.parse(content[0]!.text) as {
        checks: Array<{ id: string; status: string; detail: string }>;
      };
      const versionCheck = payload.checks.find((c) => c.id === "server-version");
      expect(versionCheck?.status).toBe("ok");
      expect(versionCheck?.detail).toContain(`${pkg.name}@${pkg.version}`);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
