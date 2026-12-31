import { execFile } from "node:child_process";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import type { GitRunner } from "../analyzers/gitBehavioralAnalyzer.js";
import { assertMigrateMateOutput, resolveReportFile } from "../reports/reportWriter.js";
import {
  computeMetricDeltas,
  refreshStateFromAnalysis,
  type MetricDelta,
  type ProjectTicket,
  type ProjectWorkspaceState
} from "../reports/workspaceDocs.js";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { exists, readFile } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import type { VerifyCheckpointInput } from "./schemas.js";

const execFileAsync = promisify(execFile);

const DEFAULT_GIT_RUNNER: GitRunner = async (args, options) => {
  const { stdout, stderr } = await execFileAsync("git", args, {
    cwd: options.cwd,
    maxBuffer: 4 * 1024 * 1024
  });
  return { stdout: String(stdout), stderr: String(stderr) };
};

export interface VerifyCheckpointOutput {
  repoPath: string;
  ticketId: string;
  passed: boolean;
  failures: string[];
  warnings: string[];
  exitCriteria: string[];
  regressions: MetricDelta[];
  metricDeltas: MetricDelta[];
  changedFiles: string[];
  twoHatsWarning?: string;
}

export interface VerifyCheckpointDeps {
  analyze?: typeof analyzeRepository;
  git?: GitRunner;
}

async function latestSourceMtimeMs(repoPath: string): Promise<number> {
  let latest = 0;
  async function walk(dir: string): Promise<void> {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (
        entry.name === ".migratemate" ||
        entry.name === ".git" ||
        entry.name === "node_modules" ||
        entry.name === "dist" ||
        entry.name === "build"
      ) {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        try {
          const info = await stat(full);
          if (info.mtimeMs > latest) {
            latest = info.mtimeMs;
          }
        } catch {
          // Ignore transient files.
        }
      }
    }
  }
  await walk(repoPath);
  return latest;
}

function extractOracleIdFromTicket(ticket: ProjectTicket): string | undefined {
  if (ticket.oracleId && ticket.oracleId.trim().length > 0) {
    return ticket.oracleId.trim();
  }
  for (const criterion of ticket.exitCriteria ?? []) {
    const match = /oracle\s+`([^`]+)`/i.exec(criterion);
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return undefined;
}

async function evaluatePortOracleCriteria(
  repoPath: string,
  outputPath: string,
  ticket: ProjectTicket
): Promise<string[]> {
  const failures: string[] = [];
  const oracleId = extractOracleIdFromTicket(ticket);
  if (!oracleId) {
    failures.push(`Port ticket ${ticket.id} has no oracleId referenced in its metadata or exitCriteria.`);
    return failures;
  }
  if (oracleId.includes("<") || oracleId.includes(">")) {
    failures.push(`Unresolved oracle placeholder "${oracleId}". Capture a golden master and set oracleId first.`);
    return failures;
  }

  const verifyDir = path.join(outputPath, "oracles", oracleId, "verifications");
  if (!(await exists(verifyDir))) {
    failures.push(`No verify_equivalence report found for oracle "${oracleId}" at ${verifyDir}.`);
    return failures;
  }

  const files = (await readdir(verifyDir)).filter((f) => f.endsWith(".json")).sort();
  if (files.length === 0) {
    failures.push(`No verify_equivalence report found for oracle "${oracleId}" at ${verifyDir}.`);
    return failures;
  }

  const latestFile = path.join(verifyDir, files[files.length - 1]!);
  let report: { verdict?: string };
  let reportMtimeMs = 0;
  try {
    report = JSON.parse(await readFile(latestFile)) as { verdict?: string };
    reportMtimeMs = (await stat(latestFile)).mtimeMs;
  } catch {
    failures.push(`Verification report ${latestFile} for oracle "${oracleId}" is unreadable or corrupt.`);
    return failures;
  }

  if (report.verdict !== "equivalent") {
    failures.push(
      `Oracle "${oracleId}" verification verdict is "${String(report.verdict ?? "missing")}" (must be "equivalent").`
    );
    return failures;
  }

  // Staleness check: source edits newer than the verification report invalidate the pass.
  const latestSrcMs = await latestSourceMtimeMs(repoPath);
  if (latestSrcMs > reportMtimeMs + 1) {
    failures.push(
      `Verify report for oracle "${oracleId}" is stale (source modified after verification); re-run verify_equivalence.`
    );
  }
  return failures;
}

/**
 * Verifies workspace exit criteria, code-metric regressions, and Two-Hats git
 * diff scope before completing an incremental migration ticket.
 * Port tickets treat metric regressions as warnings (expected during deletion),
 * evaluate oracle-based exitCriteria with staleness checks, and enforce phase order.
 * Upgrade ticket behavior is unchanged (exitCriteria are returned unevaluated).
 */
export async function handleVerifyCheckpoint(
  input: VerifyCheckpointInput,
  deps: VerifyCheckpointDeps = {}
): Promise<VerifyCheckpointOutput> {
  const repoPath = await resolveRepoPath(input.repoPath);
  const outputPathInput = input.outputPath ?? ".migratemate";
  const outputPath = assertMigrateMateOutput(repoPath, outputPathInput);
  const stateFile = resolveReportFile(outputPath, { path: "state.json" });

  if (!(await exists(stateFile))) {
    throw new MigrateMateError(
      ERROR_CODES.WORKSPACE_STATE_MISSING,
      `No workspace state exists at ${stateFile}. Run generate_report first.`,
      { repoPath, outputPath }
    );
  }

  const state = JSON.parse(await readFile(stateFile)) as ProjectWorkspaceState;
  const targetTicket = input.ticketId
    ? state.tickets.find((entry) => entry.id.toUpperCase() === input.ticketId!.trim().toUpperCase())
    : state.tickets.find((entry) => entry.status === "in_progress") ?? state.tickets[0];

  if (!targetTicket) {
    throw new MigrateMateError(
      ERROR_CODES.TICKET_NOT_FOUND,
      `Ticket "${input.ticketId ?? ""}" was not found in workspace state.`,
      { availableTickets: state.tickets.map((entry) => entry.id) }
    );
  }

  const analyze = deps.analyze ?? analyzeRepository;
  const analysis = await analyze(repoPath);
  const refreshed = refreshStateFromAnalysis(state, analysis);
  const stepDeltas = computeMetricDeltas(state.currentMetrics, refreshed.currentMetrics);
  const regressions = refreshed.metricDeltas.filter((item) => item.direction === "regressed");
  const failures: string[] = [];
  const warnings: string[] = [];
  const isPort = targetTicket.kind === "port";

  if (isPort) {
    if (analysis.testing.testFiles === 0 && !targetTicket.portTestFirstSatisfied) {
      failures.push(`Port ticket ${targetTicket.id} requires a qualifying golden master or testing.testFiles > 0.`);
    }
    for (const reg of regressions) {
      warnings.push(
        `Port metric warning (deleting source is expected during a port): ${reg.label} (${reg.baseline} -> ${reg.current}).`
      );
    }
    for (const stepReg of stepDeltas.filter((item) => item.direction === "regressed")) {
      warnings.push(`Checkpoint delta regressed: ${stepReg.label} (${stepReg.baseline} -> ${stepReg.current}).`);
    }
    failures.push(...(await evaluatePortOracleCriteria(repoPath, outputPath, targetTicket)));

    if (targetTicket.unitId && targetTicket.phase === "cutover") {
      const dualRun = state.tickets.find(
        (t) => t.kind === "port" && t.unitId === targetTicket.unitId && t.phase === "dual-run"
      );
      if (dualRun && dualRun.status !== "done") {
        failures.push(`Phase ordering failed: cutover ${targetTicket.id} requires dual-run ${dualRun.id} to be 'done'.`);
      }
    }
    if (targetTicket.unitId && targetTicket.phase === "decommission") {
      const cutover = state.tickets.find(
        (t) => t.kind === "port" && t.unitId === targetTicket.unitId && t.phase === "cutover"
      );
      if (cutover && cutover.status !== "done") {
        failures.push(
          `Phase ordering failed: decommission ${targetTicket.id} requires cutover ${cutover.id} to be 'done'.`
        );
      }
    }
  } else {
    if (targetTicket.order === 1 && analysis.testing.testFiles === 0 && !state.testGateBypassed) {
      failures.push("Baseline ticket requires testing.testFiles > 0 (or an audited user bypass).");
    }
    for (const reg of regressions) {
      failures.push(`Metric regressed since baseline: ${reg.label} (${reg.baseline} -> ${reg.current}).`);
    }
    for (const stepReg of stepDeltas.filter((item) => item.direction === "regressed")) {
      warnings.push(`Checkpoint delta regressed: ${stepReg.label} (${stepReg.baseline} -> ${stepReg.current}).`);
    }
  }

  let changedFiles: string[] = [];
  let twoHatsWarning: string | undefined;
  const git = deps.git ?? DEFAULT_GIT_RUNNER;

  if (input.checkGitScope && (deps.git || (await exists(path.join(repoPath, ".git"))))) {
    try {
      const { stdout } = await git(["status", "--porcelain"], { cwd: repoPath });
      changedFiles = stdout
        .split(/\r?\n/)
        .map((line) => line.slice(3).trim())
        .filter((file) => file.length > 0 && !file.startsWith(".migratemate/"));

      const hasProdChanges = changedFiles.some((file) => !/(?:tests?|spec|__tests__)/i.test(file));
      const hasTestChanges = changedFiles.some((file) => /(?:tests?|spec|__tests__|\.test\.|\.spec\.|Test\.)/i.test(file));
      if (isPort && (targetTicket.phase === "dual-run" || targetTicket.phase === "cutover") && changedFiles.length > 0) {
        const hasLegacySource = changedFiles.some((file) => /\.(?:c|h|php|js|py)$/i.test(file));
        const hasTargetSource = changedFiles.some((file) => /\.(?:rs|go|ts|cs|zig)$/i.test(file));
        if (hasLegacySource && hasTargetSource) {
          twoHatsWarning =
            "Two-Hats port check: parity-phase diff modifies both legacy and target files; confirm idiomatic rewrites were not mixed into parity changes.";
          warnings.push(twoHatsWarning);
        } else if (changedFiles.length > 25) {
          twoHatsWarning = `Two-Hats scope warning: ${changedFiles.length} non-workspace files modified in one step; whole-module ports may exceed 25 files.`;
          warnings.push(twoHatsWarning);
        }
      } else if (targetTicket.type === "testing" && hasProdChanges && hasTestChanges) {
        twoHatsWarning =
          "Two-Hats check: a testing ticket has both test and production file edits. Confirm no behavior changes were mixed with tests.";
        warnings.push(twoHatsWarning);
      } else if (changedFiles.length > 25) {
        twoHatsWarning = `Two-Hats scope warning: ${changedFiles.length} non-workspace files modified in one step; consider smaller slices.`;
        warnings.push(twoHatsWarning);
      }
    } catch {
      warnings.push("Could not inspect git status scope; skipped Two-Hats diff check.");
    }
  }

  return {
    repoPath,
    ticketId: targetTicket.id,
    passed: failures.length === 0,
    failures,
    warnings,
    exitCriteria: targetTicket.exitCriteria ?? [],
    regressions,
    metricDeltas: refreshed.metricDeltas,
    changedFiles,
    ...(twoHatsWarning ? { twoHatsWarning } : {})
  };
}
