import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import { handleDoctor, type DoctorDeps } from "../../src/tools/doctor.js";
import { doctorInputSchema } from "../../src/tools/schemas.js";

const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;
let tempRoot: string;

async function snapshotTree(dir: string, prefix = ""): Promise<string[]> {
  const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
  const lines: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.join(prefix, entry.name);
    if (entry.isDirectory()) {
      lines.push(`D ${rel}`);
      lines.push(...(await snapshotTree(full, rel)));
    } else {
      const info = await stat(full);
      const body = await readFile(full, "utf8");
      lines.push(`F ${rel} ${info.size} ${body.length}`);
    }
  }
  return lines;
}

function healthyDeps(overrides: Partial<DoctorDeps> = {}): DoctorDeps {
  return {
    nodeVersion: "v24.0.0",
    readOwnPackageJson: async () => ({
      name: "@migratemate/mcp-server",
      version: "0.1.0",
      engines: { node: ">=22" }
    }),
    execFile: async () => ({ stdout: "git version 2.43.0\n", stderr: "" }),
    cache: new RecipeCache(),
    ...overrides
  };
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-doctor-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
});

beforeEach(async () => {
  await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("handleDoctor", () => {
  it("reports ok with default checks and skips network and workspace when omitted", async () => {
    const fetchFn = vi.fn();
    const result = await handleDoctor(doctorInputSchema.parse({}), healthyDeps({ fetchFn: fetchFn as unknown as typeof fetch }));

    expect(result.status).toBe("ok");
    expect(result.checks.map((c) => c.id)).toEqual([
      "node-version",
      "git",
      "server-version",
      "bundled-assets",
      "recipe-indexes",
      "recipe-cache"
    ]);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(result.summary).toContain("doctor: ok");
  });

  it("warns when node version is below engines floor", async () => {
    const result = await handleDoctor(doctorInputSchema.parse({}), healthyDeps({ nodeVersion: "v20.11.0" }));
    const check = result.checks.find((c) => c.id === "node-version");
    expect(check?.status).toBe("warn");
    expect(check?.remedy).toContain(">=22");
    expect(result.status).toBe("warn");
  });

  it("warns without throwing when git is missing or too old", async () => {
    const missing = await handleDoctor(
      doctorInputSchema.parse({}),
      healthyDeps({
        execFile: async () => {
          throw new Error("spawn git ENOENT");
        }
      })
    );
    const missingCheck = missing.checks.find((c) => c.id === "git");
    expect(missingCheck?.status).toBe("warn");
    expect(missingCheck?.detail).toContain("analyze_hotspots");

    const old = await handleDoctor(
      doctorInputSchema.parse({}),
      healthyDeps({
        execFile: async () => ({ stdout: "git version 1.9.5\n", stderr: "" })
      })
    );
    expect(old.checks.find((c) => c.id === "git")?.status).toBe("warn");
  });

  it("errors on bundled-assets when no assets exist and isolates the failure", async () => {
    const result = await handleDoctor(
      doctorInputSchema.parse({}),
      healthyDeps({
        resolveAsset: (rel) => path.join(tempRoot, "missing-assets", rel),
        pathExists: () => false
      })
    );
    expect(result.status).toBe("error");
    expect(result.checks.find((c) => c.id === "bundled-assets")?.status).toBe("error");
    expect(result.checks.find((c) => c.id === "git")?.status).toBe("ok");
    expect(result.checks.find((c) => c.id === "server-version")?.status).toBe("ok");
  });

  it("isolates a throwing dependency check without aborting remaining checks", async () => {
    const result = await handleDoctor(
      doctorInputSchema.parse({}),
      healthyDeps({
        readOwnPackageJson: async () => {
          throw new Error("boom");
        }
      })
    );
    expect(result.checks.find((c) => c.id === "server-version")?.status).toBe("error");
    expect(result.checks.find((c) => c.id === "git")?.status).toBe("ok");
    expect(result.checks.find((c) => c.id === "bundled-assets")?.status).toBe("ok");
  });

  it("treats absent cache as ok and warns on corrupt cache entries naming filenames", async () => {
    const absent = await handleDoctor(doctorInputSchema.parse({}), healthyDeps());
    expect(absent.checks.find((c) => c.id === "recipe-cache")?.status).toBe("ok");

    const cache = new RecipeCache();
    const jsDir = cache.getEcosystemDir("javascript");
    await mkdir(jsDir, { recursive: true });
    await writeFile(path.join(jsDir, "metadata.json"), "{broken json", "utf8");
    await writeFile(path.join(jsDir, "index.json"), JSON.stringify({ invalid: true }), "utf8");

    const degraded = await handleDoctor(doctorInputSchema.parse({}), healthyDeps({ cache }));
    const cacheCheck = degraded.checks.find((c) => c.id === "recipe-cache");
    const indexCheck = degraded.checks.find((c) => c.id === "recipe-indexes");
    expect(cacheCheck?.status).toBe("warn");
    expect(cacheCheck?.detail).toContain("metadata.json");
    expect(cacheCheck?.detail).toContain("index.json");
    expect(cacheCheck?.remedy).toContain("refresh_recipes");
    expect(indexCheck?.status).toBe("warn");
  });

  it("handles absent workspace as ok and flags state/ticket mismatches", async () => {
    const emptyRepo = await mkdtemp(path.join(tempRoot, "empty-repo-"));
    const absent = await handleDoctor(doctorInputSchema.parse({ repoPath: emptyRepo }), healthyDeps());
    const absentCheck = absent.checks.find((c) => c.id === "workspace");
    expect(absentCheck?.status).toBe("ok");
    expect(absentCheck?.remedy).toContain("generate_report");

    const badRepo = await mkdtemp(path.join(tempRoot, "bad-ws-repo-"));
    const ticketsDir = path.join(badRepo, ".migratemate", "tickets");
    await mkdir(ticketsDir, { recursive: true });
    await writeFile(
      path.join(badRepo, ".migratemate", "state.json"),
      JSON.stringify({ tickets: [{ id: "T-001", path: "tickets/T-001-missing.md" }] }),
      "utf8"
    );
    await writeFile(path.join(ticketsDir, "T-002-orphan.md"), "# orphan\n", "utf8");

    const degraded = await handleDoctor(doctorInputSchema.parse({ repoPath: badRepo }), healthyDeps());
    const wsCheck = degraded.checks.find((c) => c.id === "workspace");
    expect(wsCheck?.status).toBe("warn");
    expect(wsCheck?.detail).toContain("T-001-missing.md");
    expect(wsCheck?.detail).toContain("T-002-orphan.md");
  });

  it("warns gracefully on network failure when includeNetwork is true", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("offline");
    });
    const result = await handleDoctor(
      doctorInputSchema.parse({ includeNetwork: true }),
      healthyDeps({ fetchFn: fetchFn as unknown as typeof fetch })
    );
    const netCheck = result.checks.find((c) => c.id === "network");
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(netCheck?.status).toBe("warn");
    expect(netCheck?.detail).toContain("offline bundled fallback still works");
    expect(result.status).toBe("warn");
  });

  it("makes zero file writes when inspecting a temp repoPath", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "readonly-repo-"));
    const ticketsDir = path.join(repo, ".migratemate", "tickets");
    await mkdir(ticketsDir, { recursive: true });
    await writeFile(
      path.join(repo, ".migratemate", "state.json"),
      JSON.stringify({ tickets: [{ id: "T-001", path: "tickets/T-001-baseline.md" }] }),
      "utf8"
    );
    await writeFile(path.join(ticketsDir, "T-001-baseline.md"), "# baseline\n", "utf8");

    const before = await snapshotTree(repo);
    const result = await handleDoctor(doctorInputSchema.parse({ repoPath: repo }), healthyDeps());
    const after = await snapshotTree(repo);

    expect(result.checks.find((c) => c.id === "workspace")?.status).toBe("ok");
    expect(after).toEqual(before);
    expect(await readdir(tempRoot)).not.toContain("cache");
  });
});
