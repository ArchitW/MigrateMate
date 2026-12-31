import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { RepositoryAnalysis } from "../../src/analyzers/types.js";
import type { OracleManifest } from "../../src/oracles/oracleTypes.js";
import { refreshStateFromAnalysis, summarizeMetrics, type ProjectWorkspaceState } from "../../src/reports/workspaceDocs.js";
import { updateTicketInputSchema, verifyCheckpointInputSchema } from "../../src/tools/schemas.js";
import { handleUpdateTicket } from "../../src/tools/updateTicket.js";
import { handleVerifyCheckpoint } from "../../src/tools/verifyCheckpoint.js";
import { ERROR_CODES } from "../../src/utils/errors.js";

let tempRoot: string;

function makeAnalysis(repoPath: string, testFiles = 0, overrides: Partial<RepositoryAnalysis["metrics"]> = {}): RepositoryAnalysis {
  const emptyEntry = { count: 0, files: 0, samples: [] };
  return {
    repoPath,
    ecosystem: "c",
    ecosystems: ["c"],
    languages: ["c"],
    packageManager: "unknown",
    runtime: { sources: [] },
    dependencies: {},
    devDependencies: {},
    peerDependencies: {},
    optionalDependencies: {},
    frameworks: [],
    testing: {
      detected: testFiles > 0,
      frameworks: [],
      testScripts: [],
      testFiles,
      coverageDetected: false,
      confidence: testFiles > 0 ? "high" : "none"
    },
    buildTools: [],
    ci: { detected: false, providers: [] },
    docker: { detected: false, files: [] },
    risks: [],
    summary: { overallRisk: "medium", riskCount: 0, highCount: 0, mediumCount: 0, lowCount: 0, criticalCount: 0 },
    metrics: {
      scannedFiles: 5,
      sqlConcatenation: emptyEntry,
      unguardedRedirects: emptyEntry,
      hardcodedSecrets: emptyEntry,
      xssSinks: emptyEntry,
      deprecatedRuntimeApis: emptyEntry,
      errorSuppression: emptyEntry,
      webrootClutter: emptyEntry,
      ...overrides
    }
  } as RepositoryAnalysis;
}

async function writeOracle(
  repo: string,
  id: string,
  overrides: Partial<OracleManifest> = {}
): Promise<void> {
  const dir = path.join(repo, ".migratemate", "oracles", id);
  await mkdir(dir, { recursive: true });
  const manifest: OracleManifest = {
    schemaVersion: "1",
    id,
    command: ["node", "-e", "console.log('ok')"],
    cwd: ".",
    normalizers: [],
    timeoutMs: 30000,
    maxOutputBytes: 1048576,
    stabilityRuns: 1,
    envAllowlist: {},
    git: { sha: "abc123", dirty: false },
    capturedAt: new Date().toISOString(),
    serverVersion: "0.1.0",
    exitCode: 0,
    timedOut: false,
    stdoutTruncated: false,
    stderrTruncated: false,
    stdoutBytes: 3,
    stderrBytes: 0,
    normalizationRemovedFraction: { stdout: 0, stderr: 0 },
    stability: { runs: 1, stable: true, differingRegions: [] },
    warnings: [],
    caveat: "caveat",
    artifacts: { stdout: "stdout.txt", stderr: "stderr.txt", exitCode: "exit-code.txt" },
    ...overrides
  };
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
  await writeFile(path.join(dir, "stdout.txt"), manifest.stdoutBytes > 0 ? "ok\n" : "");
  await writeFile(path.join(dir, "stderr.txt"), "");
  await writeFile(path.join(dir, "exit-code.txt"), `${String(manifest.exitCode)}\n`);
}

async function writeVerifyReport(repo: string, oracleId: string, verdict: string, mtimeMs?: number): Promise<string> {
  const dir = path.join(repo, ".migratemate", "oracles", oracleId, "verifications");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, "2026-12-31T00-00-00-000Z-aaaa.json");
  await writeFile(file, JSON.stringify({ verdict, oracleId }));
  if (mtimeMs !== undefined) {
    const dt = new Date(mtimeMs);
    await utimes(file, dt, dt);
  }
  return file;
}

async function makeWorkspace(repo: string): Promise<ProjectWorkspaceState> {
  const analysis = makeAnalysis(repo, 0);
  const metrics = summarizeMetrics(analysis);
  const state: ProjectWorkspaceState = {
    schemaVersion: "0.1",
    repoPath: repo,
    projectName: "c-demo",
    ecosystems: ["c"],
    overallRisk: "medium",
    strategy: "strangler-fig",
    preconditions: [],
    updatedAt: "2026-12-31T00:00:00.000Z",
    baselineMetrics: metrics,
    currentMetrics: metrics,
    metricDeltas: [],
    findings: [],
    tickets: [
      {
        id: "T-001",
        order: 1,
        title: "Add characterization tests",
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
      },
      {
        id: "T-002",
        order: 2,
        title: "Upgrade dependency",
        type: "libraries",
        risk: "low",
        status: "todo",
        path: "tickets/T-002.md",
        recipeIds: [],
        actions: [],
        validation: [],
        rollback: "revert",
        notes: [],
        updatedAt: "2026-12-31T00:00:00.000Z"
      },
      {
        id: "P-001",
        order: 3,
        title: "Port parser (dual-run)",
        type: "architecture",
        risk: "medium",
        status: "todo",
        path: "tickets/P-001.md",
        recipeIds: ["dual-run-verification"],
        actions: [],
        validation: [],
        exitCriteria: ["verify_equivalence returns `equivalent` for oracle `<oracle-id-for-parser>`."],
        rollback: "revert",
        notes: [],
        updatedAt: "2026-12-31T00:00:00.000Z",
        kind: "port",
        unitId: "parser",
        boundaryKind: "ffi",
        phase: "dual-run",
        oracleId: "<oracle-id-for-parser>"
      },
      {
        id: "P-002",
        order: 4,
        title: "Port parser (cutover)",
        type: "architecture",
        risk: "medium",
        status: "todo",
        path: "tickets/P-002.md",
        recipeIds: ["feature-flag-cutover"],
        actions: [],
        validation: [],
        exitCriteria: ["verify_equivalence returns `equivalent` for oracle `parser-ok`."],
        rollback: "revert",
        notes: [],
        updatedAt: "2026-12-31T00:00:00.000Z",
        kind: "port",
        unitId: "parser",
        boundaryKind: "ffi",
        phase: "cutover",
        oracleId: "parser-ok"
      }
    ]
  };
  await mkdir(path.join(repo, ".migratemate"), { recursive: true });
  await writeFile(path.join(repo, ".migratemate", "state.json"), JSON.stringify(state, null, 2));
  await writeFile(path.join(repo, "main.c"), "int main(void) { return 0; }\n");
  return state;
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-port-gates-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("port-aware verification gates", () => {
  it("runs the full port matrix (a)-(h) without mutating global testGateBypassed", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "matrix-"));
    await makeWorkspace(repo);
    const analyze = async () => makeAnalysis(repo, 0);

    // (b) zero test files + no qualifying oracle → blocked
    await expect(
      handleUpdateTicket(
        updateTicketInputSchema.parse({ repoPath: repo, ticketId: "P-001", status: "in_progress" }),
        { analyze }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.TEST_GATE_FAILED });

    // (c) unstable / failing-command / empty oracles do NOT qualify
    await writeOracle(repo, "unstable-o", { stability: { runs: 2, stable: false, differingRegions: [] } });
    await expect(
      handleUpdateTicket(
        updateTicketInputSchema.parse({ repoPath: repo, ticketId: "P-001", status: "in_progress", oracleId: "unstable-o" }),
        { analyze }
      )
    ).rejects.toThrow(/unstable/);

    await writeOracle(repo, "failing-o", { exitCode: 2 });
    await expect(
      handleUpdateTicket(
        updateTicketInputSchema.parse({ repoPath: repo, ticketId: "P-001", status: "in_progress", oracleId: "failing-o" }),
        { analyze }
      )
    ).rejects.toThrow(/failing command/);

    await writeOracle(repo, "empty-o", { stdoutBytes: 0, stderrBytes: 0 });
    await expect(
      handleUpdateTicket(
        updateTicketInputSchema.parse({ repoPath: repo, ticketId: "P-001", status: "in_progress", oracleId: "empty-o" }),
        { analyze }
      )
    ).rejects.toThrow(/empty output/);

    // (a) qualifying oracle unblocks P-001 per-ticket ONLY
    await writeOracle(repo, "parser-ok");
    const started = await handleUpdateTicket(
      updateTicketInputSchema.parse({ repoPath: repo, ticketId: "P-001", status: "in_progress", oracleId: "parser-ok" }),
      { analyze }
    );
    expect(started.ticket.status).toBe("in_progress");
    expect(started.ticket.portTestFirstSatisfied?.oracleId).toBe("parser-ok");
    expect(started.testGateBypassed).toBeUndefined();
    const decisions = await readFile(path.join(repo, ".migratemate", "decisions.md"), "utf8");
    expect(decisions).toContain("Port test-first satisfied by golden master (P-001, parser-ok)");

    // (h) later UPGRADE ticket T-002 is STILL blocked and state.testGateBypassed is unset!
    await expect(
      handleUpdateTicket(
        updateTicketInputSchema.parse({ repoPath: repo, ticketId: "T-002", status: "in_progress" }),
        { analyze }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.TEST_GATE_FAILED });

    // (e) missing / divergent / inconclusive verify reports → failure
    const missingChk = await handleVerifyCheckpoint(
      verifyCheckpointInputSchema.parse({ repoPath: repo, ticketId: "P-001", checkGitScope: false }),
      { analyze }
    );
    expect(missingChk.passed).toBe(false);
    expect(missingChk.failures[0]).toContain("No verify_equivalence report found");

    const futureMs = Date.now() + 10_000;
    await writeVerifyReport(repo, "parser-ok", "divergent", futureMs);
    const divChk = await handleVerifyCheckpoint(
      verifyCheckpointInputSchema.parse({ repoPath: repo, ticketId: "P-001", checkGitScope: false }),
      { analyze }
    );
    expect(divChk.passed).toBe(false);
    expect(divChk.failures[0]).toContain("divergent");

    await writeVerifyReport(repo, "parser-ok", "inconclusive", futureMs);
    const incChk = await handleVerifyCheckpoint(
      verifyCheckpointInputSchema.parse({ repoPath: repo, ticketId: "P-001", checkGitScope: false }),
      { analyze }
    );
    expect(incChk.passed).toBe(false);
    expect(incChk.failures[0]).toContain("inconclusive");

    // (f) stale verify report (older than source mtime) → failure
    await writeVerifyReport(repo, "parser-ok", "equivalent", Date.now() - 60_000);
    const staleChk = await handleVerifyCheckpoint(
      verifyCheckpointInputSchema.parse({ repoPath: repo, ticketId: "P-001", checkGitScope: false }),
      { analyze }
    );
    expect(staleChk.passed).toBe(false);
    expect(staleChk.failures[0]).toContain("stale");

    // (d) large metric regression on port ticket → WARNING, passed:true (with fresh equivalent oracle)
    await writeVerifyReport(repo, "parser-ok", "equivalent", futureMs);
    const regressedAnalysis = makeAnalysis(repo, 0, {
      errorSuppression: { count: 99, files: 10, samples: [] }
    });
    const warnChk = await handleVerifyCheckpoint(
      verifyCheckpointInputSchema.parse({ repoPath: repo, ticketId: "P-001", checkGitScope: true }),
      {
        analyze: async () => regressedAnalysis,
        git: async () => ({ stdout: " M src/parser.c\n M src/parser.rs\n", stderr: "" })
      }
    );
    expect(warnChk.passed).toBe(true);
    expect(warnChk.warnings.some((w) => w.includes("Port metric warning"))).toBe(true);
    expect(warnChk.twoHatsWarning).toContain("parity-phase diff");

    // (g) cutover before dual-run → failure; force+note → allowed and logged
    await handleUpdateTicket(
      updateTicketInputSchema.parse({ repoPath: repo, ticketId: "P-002", status: "in_progress", oracleId: "parser-ok" }),
      { analyze }
    );
    await expect(
      handleUpdateTicket(
        updateTicketInputSchema.parse({ repoPath: repo, ticketId: "P-002", status: "done" }),
        { analyze }
      )
    ).rejects.toThrow(/Phase ordering failed/);

    const bypassedCutover = await handleUpdateTicket(
      updateTicketInputSchema.parse({
        repoPath: repo,
        ticketId: "P-002",
        status: "done",
        force: true,
        note: "emergency cutover approved by owner"
      }),
      { analyze }
    );
    expect(bypassedCutover.ticket.status).toBe("done");
    expect(bypassedCutover.testGateBypassed).toBeUndefined();
    const decisionsAfter = await readFile(path.join(repo, ".migratemate", "decisions.md"), "utf8");
    expect(decisionsAfter).toContain("bypass port phase-ordering gate (P-002, cutover)");
  });

  it("rejects kind mutation, preserves port fields across refreshStateFromAnalysis, and handles legacy state.json", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "legacy-"));
    const state = await makeWorkspace(repo);
    const refreshed = refreshStateFromAnalysis(state, makeAnalysis(repo, 0));
    const portAfter = refreshed.tickets.find((t) => t.id === "P-001");
    expect(portAfter).toMatchObject({ kind: "port", unitId: "parser", phase: "dual-run", boundaryKind: "ffi" });

    // Reject kind mutation even when bypassing zod
    await expect(
      handleUpdateTicket({ repoPath: repo, ticketId: "P-001", status: "todo", outputPath: ".migratemate", force: false, kind: "upgrade" } as never)
    ).rejects.toThrow(/Ticket kind cannot be changed/);

    // Legacy state.json without `kind` behaves as upgrade
    const legacyState = {
      ...state,
      tickets: state.tickets.slice(0, 2).map(({ kind: _k, ...rest }) => rest)
    };
    await writeFile(path.join(repo, ".migratemate", "state.json"), JSON.stringify(legacyState, null, 2));
    await expect(
      handleUpdateTicket(
        updateTicketInputSchema.parse({ repoPath: repo, ticketId: "T-001", status: "done" }),
        { analyze: async () => makeAnalysis(repo, 0) }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.TEST_GATE_FAILED });
  });
});
