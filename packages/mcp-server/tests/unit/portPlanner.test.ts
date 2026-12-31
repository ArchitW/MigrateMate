import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { analyzeRepository } from "../../src/analyzers/analyzeRepository.js";
import { readOracleGitState } from "../../src/oracles/oracleRunner.js";
import { handleGeneratePortPlan } from "../../src/tools/generatePortPlan.js";
import { handleGenerateReport } from "../../src/tools/generateReport.js";
import { generatePortPlanInputSchema, generateReportInputSchema } from "../../src/tools/schemas.js";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const cFixturePath = path.resolve(testDir, "..", "fixtures", "c-project");

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

async function snapshotTree(root: string): Promise<string[]> {
  const results: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      results.push(entry.isDirectory() ? `${rel}/` : rel);
      if (entry.isDirectory()) {
        await walk(full);
      }
    }
  }
  await walk(root);
  return results.sort();
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-port-plan-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("port-map planner (generate_port_plan)", () => {
  it("groups unguarded C cycles, does NOT group guarded header cycles, propagates uncertainty, and preserves .migratemate/ sandbox", async () => {
    const repo = path.join(tempRoot, "c-port");
    await cp(cFixturePath, repo, { recursive: true });
    const before = await snapshotTree(repo);

    const plan = await handleGeneratePortPlan(
      generatePortPlanInputSchema.parse({ repoPath: repo, targetEcosystem: "rust" })
    );

    // 1. Support tier & incomplete graph propagation
    expect(plan.supportTier).toBe("verified pair");
    expect(plan.graphIncomplete).toBe(true);
    expect(plan.incompleteReasons.some((r) => r.includes("unresolved include"))).toBe(true);
    expect(plan.units.some((u) => u.provisional)).toBe(true);

    // 2. Unguarded cycle MUST be co-ported in one unit
    const rawUnit = plan.units.find((u) => u.files.includes("include/raw_a.h"));
    expect(rawUnit?.files).toEqual(["include/raw_a.h", "include/raw_b.h"]);
    expect(rawUnit?.groupingReason).toContain("unguarded circular dependency");

    // 3. Guarded header cycle MUST NOT force grouping
    const guardedA = plan.units.find((u) => u.files.includes("include/guarded_a.h"));
    const guardedB = plan.units.find((u) => u.files.includes("include/guarded_b.h"));
    expect(guardedA?.id).not.toBe(guardedB?.id);
    expect(guardedA?.groupingReason).toContain("Guarded header cycle");

    // 4. Header/source pairing works without breaking standalone units
    const parserUnit = plan.units.find((u) => u.files.includes("src/parser.c"));
    expect(parserUnit?.files).toEqual(["include/parser.h", "src/parser.c"]);
    expect(parserUnit?.contractDraft).toContain("draft, unverified");
    expect(parserUnit?.contractDraft).toContain("parse_record");

    // 5. Ordering explainability + leaf-before-hub check
    expect(plan.units[0]?.fanIn).toBe(0);
    expect(plan.units[0]?.whyThisRank).toContain("leaf unit");
    const typesUnit = plan.units.find((u) => u.files.includes("include/types.h"));
    expect(typesUnit && typesUnit.rank > plan.units[0]!.rank).toBe(true);

    // 6. No fabricated target commands & explicit SUPPLY placeholders
    expect(plan.markdown).toContain("SUPPLY:");
    expect(plan.markdown).not.toMatch(/\bcargo\s+(?:test|build|check)\b/i);
    expect(plan.markdown).not.toMatch(/\bgo\s+(?:test|build)\b/i);
    expect(plan.markdown).not.toMatch(/\bdotnet\s+(?:test|build)\b/i);

    // 7. Three phases per unit chained to baselines + updated port-aware note
    expect(plan.tickets.length).toBe(plan.units.length * 3);
    expect(plan.tickets.every((t) => t.kind === "port")).toBe(true);
    expect(plan.markdown).toContain("verify_equivalence");
    expect(plan.markdown).toContain("Port tickets (P-XXX) use per-ticket qualifying-oracle test-first gates");
    expect(plan.markdown).not.toContain("NOT port-aware yet");

    // 7b. P-XXX tickets are persisted into state.json (order >= 1000 so T-001 stays order 1)
    const stateAfterPlan = JSON.parse(
      await readFile(path.join(repo, ".migratemate", "state.json"), "utf8")
    ) as { tickets: Array<{ id: string; kind?: string; order: number; status: string }> };
    const persistedPortIds = stateAfterPlan.tickets.filter((t) => t.kind === "port").map((t) => t.id);
    expect(persistedPortIds).toEqual(plan.tickets.map((t) => t.id));
    expect(stateAfterPlan.tickets.every((t) => t.order >= 1000)).toBe(true);

    // 8. Writes strictly confined under .migratemate/
    const after = await snapshotTree(repo);
    const added = after.filter((entry) => !before.includes(entry));
    expect(added.length).toBeGreaterThan(0);
    expect(added.every((entry) => entry.startsWith(".migratemate/"))).toBe(true);

    // 9. Determinism: running twice yields byte-identical port-map.md
    const secondRun = await handleGeneratePortPlan(
      generatePortPlanInputSchema.parse({ repoPath: repo, targetEcosystem: "rust" })
    );
    expect(secondRun.markdown).toBe(plan.markdown);

    // 10. generate_report(overwrite=true) preserves port-map.md, contracts/, P-XXX files, and P-XXX entries in state.json
    const contractRel = plan.contractFiles[0]!.path;
    const ticketRel = plan.tickets[0]!.path;
    await handleGenerateReport(generateReportInputSchema.parse({ repoPath: repo, overwrite: true }));
    expect(await readFile(path.join(repo, ".migratemate", "port-map.md"), "utf8")).toBe(plan.markdown);
    expect(await readFile(path.join(repo, ".migratemate", contractRel), "utf8")).toBe(
      plan.contractFiles[0]!.content
    );
    expect(await readFile(path.join(repo, ".migratemate", ticketRel), "utf8")).toBe(plan.tickets[0]!.markdown);
    const stateAfterReport = JSON.parse(
      await readFile(path.join(repo, ".migratemate", "state.json"), "utf8")
    ) as { tickets: Array<{ id: string; kind?: string; order: number }> };
    expect(stateAfterReport.tickets.some((t) => t.order === 1 && t.kind !== "port")).toBe(true);
    expect(stateAfterReport.tickets.filter((t) => t.kind === "port").map((t) => t.id)).toEqual(
      plan.tickets.map((t) => t.id)
    );
  });

  it("produces a useful process-only plan for an unsupported target ecosystem", async () => {
    const repo = path.join(tempRoot, "unsupported-target");
    await cp(cFixturePath, repo, { recursive: true });
    await writeFile(path.join(repo, "README.md"), "# demo\n");

    const plan = await handleGeneratePortPlan(
      generatePortPlanInputSchema.parse({ repoPath: repo, targetEcosystem: "zig" })
    );
    expect(plan.supportTier).toBe("unsupported target — process-only plan");
    expect(plan.markdown).toContain("golden-master-approval-testing");
    expect(plan.markdown).toContain("strangler-fig-migration");
    expect(plan.markdown).toContain("SUPPLY: target zig build/test command");
    expect(plan.units.length).toBeGreaterThan(0);
  });

  it("ignores .migratemate/ in readOracleGitState, preserves 'c' in co-located C+Rust repos, and excludes non-C helper files", async () => {
    const repo = path.join(tempRoot, "c-plus-rust");
    await cp(cFixturePath, repo, { recursive: true });
    await mkdir(path.join(repo, "rust", "src"), { recursive: true });
    await writeFile(path.join(repo, "rust", "Cargo.toml"), '[package]\nname = "demo"\nversion = "0.1.0"\nedition = "2021"\n');
    await writeFile(path.join(repo, "rust", "src", "lib.rs"), "pub fn ok() {}\n");
    await writeFile(path.join(repo, "helper.mjs"), "export const x = 1;\n");

    // D3: root Makefile C repo with nested rust/Cargo.toml must keep "c" first in ecosystems.
    const analysis = await analyzeRepository(repo);
    expect(analysis.ecosystems[0]).toBe("c");
    expect(analysis.ecosystems).toContain("rust");

    // D7: C port plan excludes helper.mjs and rust/src/lib.rs.
    const plan = await handleGeneratePortPlan(
      generatePortPlanInputSchema.parse({ repoPath: repo, targetEcosystem: "rust" })
    );
    expect(plan.sourceEcosystem).toBe("c");
    const allUnitFiles = plan.units.flatMap((u) => u.files);
    expect(allUnitFiles.every((f) => f.endsWith(".c") || f.endsWith(".h"))).toBe(true);
    expect(allUnitFiles).not.toContain("helper.mjs");
    expect(allUnitFiles).not.toContain("rust/src/lib.rs");

    // D2: readOracleGitState ignores .migratemate/ writes on a clean repo, still catches real edits.
    const gitEnv = {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
      GIT_CONFIG_NOSYSTEM: "1"
    };
    execFileSync("git", ["init", "-b", "main"], { cwd: repo, env: gitEnv });
    execFileSync("git", ["add", "Makefile", "src", "include", "rust", "helper.mjs"], { cwd: repo, env: gitEnv });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repo, env: gitEnv });

    const stateWithWorkspaceOnly = await readOracleGitState(repo);
    expect(stateWithWorkspaceOnly.dirty).toBe(false);

    await writeFile(path.join(repo, "helper.mjs"), "export const x = 2;\n");
    const stateWithSourceEdit = await readOracleGitState(repo);
    expect(stateWithSourceEdit.dirty).toBe(true);
  });
});
