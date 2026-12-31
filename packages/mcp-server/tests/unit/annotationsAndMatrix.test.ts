import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { cp, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createProfileRegistry, REGISTERED_PROFILES, type ProfileDefinition } from "../../src/profiles/index.js";
import { buildSupportMatrix, SUPPORT_MATRIX_URI } from "../../src/resources/supportMatrix.js";
import { createServer } from "../../src/server.js";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const jsFixture = path.resolve(testDir, "..", "fixtures", "node12-express-no-tests");

async function snapshotTree(root: string): Promise<string[]> {
  const out: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      out.push(entry.isDirectory() ? `${rel}/` : rel);
      if (entry.isDirectory()) {
        await walk(full);
      }
    }
  }
  await walk(root);
  return out.sort();
}

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-ann-"));
});

afterAll(async () => {
  vi.unstubAllGlobals();
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("tool annotations honesty and derived support-matrix resource", () => {
  it("declares complete annotations on all 18 tools and passes zero-write honesty test for every readOnlyHint:true tool", async () => {
    const repo = path.join(tempRoot, "honesty-repo");
    const cacheDir = path.join(tempRoot, "honesty-cache");
    await cp(jsFixture, repo, { recursive: true });
    await writeFile(path.join(repo, ".migratemate-placeholder"), "x"); // Ensure non-empty baseline
    await rm(path.join(repo, ".migratemate-placeholder"));
    const fs = await import("node:fs/promises");
    await fs.mkdir(cacheDir, { recursive: true });
    process.env.MIGRATEMATE_CACHE_DIR = cacheDir;

    // Seed minimal workspace state so verify_checkpoint can run without failing on missing state.
    await fs.mkdir(path.join(repo, ".migratemate"), { recursive: true });
    await writeFile(
      path.join(repo, ".migratemate", "state.json"),
      JSON.stringify({
        schemaVersion: "0.1",
        repoPath: repo,
        projectName: "fixture",
        ecosystems: ["javascript"],
        overallRisk: "medium",
        strategy: "incremental",
        preconditions: [],
        updatedAt: "2026-12-31T00:00:00.000Z",
        baselineMetrics: {
          scannedFiles: 1,
          testFiles: 0,
          sqlConcatenation: 0,
          unguardedRedirects: 0,
          hardcodedSecrets: 0,
          xssSinks: 0,
          deprecatedRuntimeApis: 0,
          errorSuppression: 0,
          webrootClutter: 0
        },
        currentMetrics: {
          scannedFiles: 1,
          testFiles: 0,
          sqlConcatenation: 0,
          unguardedRedirects: 0,
          hardcodedSecrets: 0,
          xssSinks: 0,
          deprecatedRuntimeApis: 0,
          errorSuppression: 0,
          webrootClutter: 0
        },
        metricDeltas: [],
        findings: [],
        tickets: [
          {
            id: "T-001",
            order: 1,
            title: "Baseline",
            type: "testing",
            risk: "medium",
            status: "todo",
            path: "tickets/T-001.md",
            recipeIds: [],
            actions: [],
            validation: [],
            rollback: "revert",
            notes: [],
            updatedAt: "2026-12-31T00:00:00.000Z"
          }
        ]
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Network blocked during honesty test");
      })
    );

    const [ct, st] = InMemoryTransport.createLinkedPair();
    const server = createServer();
    const client = new Client({ name: "honesty-test", version: "0.1.0" }, { capabilities: {} });
    await server.connect(st);
    await client.connect(ct);

    try {
      const list = await client.listTools();
      expect(list.tools).toHaveLength(18);
      for (const tool of list.tools) {
        expect(tool.annotations).toBeDefined();
        expect(typeof tool.annotations?.title).toBe("string");
        expect(typeof tool.annotations?.readOnlyHint).toBe("boolean");
        expect(typeof tool.annotations?.destructiveHint).toBe("boolean");
        expect(typeof tool.annotations?.idempotentHint).toBe("boolean");
        expect(typeof tool.annotations?.openWorldHint).toBe("boolean");
      }

      const readOnlyTools = list.tools.filter((t) => t.annotations?.readOnlyHint === true);
      expect(readOnlyTools.map((t) => t.name).sort()).toEqual([
        "analyze_hotspots",
        "analyze_repository",
        "doctor",
        "map_dependencies",
        "search_recipes",
        "suggest_seams",
        "verify_checkpoint"
      ]);

      const repoBefore = await snapshotTree(repo);
      const cacheBefore = await snapshotTree(cacheDir);

      const argsByTool: Record<string, Record<string, unknown>> = {
        analyze_repository: { repoPath: repo },
        analyze_hotspots: { repoPath: repo },
        map_dependencies: { repoPath: repo },
        suggest_seams: { repoPath: repo },
        search_recipes: { ecosystem: "javascript" },
        verify_checkpoint: { repoPath: repo, ticketId: "T-001", checkGitScope: false },
        doctor: { repoPath: repo, includeNetwork: false }
      };

      for (const tool of readOnlyTools) {
        const res = await client.callTool({ name: tool.name, arguments: argsByTool[tool.name]! });
        expect(res.isError, `readOnlyHint tool ${tool.name} returned error`).not.toBe(true);
      }

      expect(await snapshotTree(repo)).toEqual(repoBefore);
      expect(await snapshotTree(cacheDir)).toEqual(cacheBefore);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("exposes derived migratemate://support-matrix resource and reflects isolated registry changes", async () => {
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const server = createServer();
    const client = new Client({ name: "matrix-test", version: "0.1.0" }, { capabilities: {} });
    await server.connect(st);
    await client.connect(ct);

    try {
      const resources = await client.listResources();
      expect(resources.resources.map((r) => r.uri)).toEqual([SUPPORT_MATRIX_URI]);

      const readRes = await client.readResource({ uri: SUPPORT_MATRIX_URI });
      const text = (readRes.contents[0] as { text: string }).text;
      const matrix = JSON.parse(text) as ReturnType<typeof buildSupportMatrix>;

      expect(matrix.totalProfiles).toBe(REGISTERED_PROFILES.length);
      expect(matrix.totalBundledRecipes).toBeGreaterThanOrEqual(109);
      const c99 = matrix.portRecipes.find((p) => p.id === "c99-to-rust");
      expect(c99).toMatchObject({
        id: "c99-to-rust",
        sourceEcosystem: "c",
        target: "rust",
        status: "stable"
      });
    } finally {
      await client.close();
      await server.close();
    }

    // Rot-proof derivation check with an isolated fake profile
    const fakeProfile: ProfileDefinition<"zig-fixture"> = {
      id: "zig-fixture",
      label: "Zig Fixture",
      capabilities: {
        analyzer: "genericOnly",
        dependencyGraph: "none",
        seamDetection: "none",
        recipeCoverage: "none"
      }
    };
    const isolated = createProfileRegistry([...REGISTERED_PROFILES, fakeProfile]);
    const derived = buildSupportMatrix(isolated);
    expect(derived.totalProfiles).toBe(REGISTERED_PROFILES.length + 1);
    expect(derived.ecosystems.find((e) => e.id === "zig-fixture")).toMatchObject({
      recipeCoverage: "none",
      recipeCount: 0
    });
  });
});
