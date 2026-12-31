import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import matter from "gray-matter";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");
const demoDir = path.join(repoRoot, "examples", "c99-port-demo");
const workspaceDir = path.join(demoDir, ".migratemate");
const EXPECTED_ORACLES = [
  "demo-cli-file",
  "demo-cli-punctuation",
  "demo-cli-empty",
  "demo-cli-stdin"
] as const;

describe("C99 -> Rust port case study evidence (static, CI-safe)", () => {
  it("contains committed oracle manifests (clean git tree, zero normalizers) and equivalent verification reports", () => {
    for (const id of EXPECTED_ORACLES) {
      const oracleDir = path.join(workspaceDir, "oracles", id);
      const manifestPath = path.join(oracleDir, "manifest.json");
      expect(fs.existsSync(manifestPath)).toBe(true);

      const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
        schemaVersion: string;
        id: string;
        normalizers: unknown[];
        exitCode: number;
        git: { dirty: boolean };
        stability: { stable: boolean; runs: number };
      };
      expect(manifest.schemaVersion).toBe("1");
      expect(manifest.id).toBe(id);
      expect(manifest.normalizers).toEqual([]);
      expect(manifest.exitCode).toBe(0);
      expect(manifest.git.dirty).toBe(false);
      expect(manifest.stability.stable).toBe(true);
      expect(manifest.stability.runs).toBeGreaterThanOrEqual(2);

      const verifyDir = path.join(oracleDir, "verifications");
      const reports = fs.readdirSync(verifyDir).filter((f) => f.endsWith(".json")).sort();
      expect(reports.length).toBeGreaterThanOrEqual(1);
      const latestReport = JSON.parse(
        fs.readFileSync(path.join(verifyDir, reports[reports.length - 1]!), "utf8")
      ) as { verdict: string; stdoutDiff: { match: boolean }; stderrDiff: { match: boolean } };
      expect(latestReport.verdict).toBe("equivalent");
      expect(latestReport.stdoutDiff.match).toBe(true);
      expect(latestReport.stderrDiff.match).toBe(true);
    }
  });

  it("verifies end-to-end port-map, state.json persistence, negative phase gate, and checkpoint passes", () => {
    expect(fs.existsSync(path.join(demoDir, "CASE-STUDY.md"))).toBe(true);
    expect(fs.existsSync(path.join(workspaceDir, "port-map.md"))).toBe(true);
    expect(fs.existsSync(path.join(workspaceDir, "contracts", "src-stats-h.md"))).toBe(true);

    const state = JSON.parse(fs.readFileSync(path.join(workspaceDir, "state.json"), "utf8")) as {
      tickets: Array<{ id: string; kind?: string; phase?: string; status: string }>;
      testGateBypassed?: unknown;
    };
    expect(state.testGateBypassed).toBeUndefined();
    const p001 = state.tickets.find((t) => t.id === "P-001");
    const p002 = state.tickets.find((t) => t.id === "P-002");
    const p003 = state.tickets.find((t) => t.id === "P-003");
    expect(p001).toMatchObject({ kind: "port", phase: "dual-run", status: "done" });
    expect(p002).toMatchObject({ kind: "port", phase: "cutover", status: "done" });
    expect(p003).toMatchObject({ kind: "port", phase: "decommission", status: "todo" });

    const ticketFiles = fs
      .readdirSync(path.join(workspaceDir, "tickets"))
      .filter((f) => /^P-\d+.*\.md$/.test(f));
    expect(ticketFiles.length).toBe(12);

    const summary = JSON.parse(
      fs.readFileSync(path.join(workspaceDir, "case-study-summary.json"), "utf8")
    ) as {
      analysis: { ecosystem: string; ecosystems: string[] };
      portPlan: { supportTier: string; units: Array<{ id: string }> };
      recommendations: { defaultIncludesC99ToRust: boolean };
      generateReportSurvival: {
        survivedPortMap: boolean;
        survivedContracts: boolean;
        survivedPortTickets: boolean;
        survivedOracles: boolean;
      };
      portGateAttempts: {
        negativeCutoverP002BeforeP001: { isError: boolean; data: { error: { code: string; message: string } } };
        verifyP001: { data: { passed: boolean; failures: string[] } };
        verifyP002: { data: { passed: boolean; failures: string[] } };
      };
    };

    expect(summary.analysis.ecosystem).toBe("c");
    expect(summary.analysis.ecosystems).toEqual(["c", "rust"]);
    expect(summary.portPlan.supportTier).toBe("verified pair");
    expect(summary.portPlan.units.length).toBe(4);
    expect(summary.recommendations.defaultIncludesC99ToRust).toBe(true);
    expect(summary.generateReportSurvival.survivedPortMap).toBe(true);
    expect(summary.generateReportSurvival.survivedContracts).toBe(true);
    expect(summary.generateReportSurvival.survivedPortTickets).toBe(true);
    expect(summary.generateReportSurvival.survivedOracles).toBe(true);

    // Negative gate test: cutover before dual-run blocked with TEST_GATE_FAILED (no force bypass).
    expect(summary.portGateAttempts.negativeCutoverP002BeforeP001.isError).toBe(true);
    expect(summary.portGateAttempts.negativeCutoverP002BeforeP001.data.error.code).toBe("TEST_GATE_FAILED");
    expect(summary.portGateAttempts.negativeCutoverP002BeforeP001.data.error.message).toContain(
      "Phase ordering failed"
    );
    expect(summary.portGateAttempts.verifyP001.data.passed).toBe(true);
    expect(summary.portGateAttempts.verifyP001.data.failures).toEqual([]);
    expect(summary.portGateAttempts.verifyP002.data.passed).toBe(true);
    expect(summary.portGateAttempts.verifyP002.data.failures).toEqual([]);
  });

  it("promotes c99-to-rust to stable now that end-to-end evidence is committed", () => {
    const recipeRaw = fs.readFileSync(path.join(repoRoot, "recipes", "c", "language", "c99-to-rust.md"), "utf8");
    const parsed = matter(recipeRaw);
    expect(parsed.data.status).toBe("stable");

    const index = JSON.parse(
      fs.readFileSync(path.join(repoRoot, "recipes", "c", "index.json"), "utf8")
    ) as { recipes: Array<{ id: string; status: string }> };
    const entry = index.recipes.find((r) => r.id === "c99-to-rust");
    expect(entry?.status).toBe("stable");
  });

  it("tracks no compiled binaries, object files, or rust/target artifacts under examples/c99-port-demo", () => {
    const tracked = execFileSync("git", ["ls-files", "examples/c99-port-demo"], {
      cwd: repoRoot,
      encoding: "utf8"
    })
      .split(/\r?\n/)
      .filter(Boolean);

    const forbidden = tracked.filter(
      (f) =>
        f.endsWith(".o") ||
        f.includes("/build/") ||
        f.includes("/target/") ||
        f.includes("/.git/")
    );
    expect(forbidden).toEqual([]);
  });
});
