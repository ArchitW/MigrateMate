import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import type { GitRunner } from "../analyzers/gitBehavioralAnalyzer.js";
import { assertMigrateMateOutput, resolveReportFile } from "../reports/reportWriter.js";
import {
  computeMetricDeltas,
  refreshStateFromAnalysis,
  type MetricDelta,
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

/**
 * Verifies workspace exit criteria, code-metric regressions, and Two-Hats git
 * diff scope before completing an incremental migration ticket.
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

  if (targetTicket.order === 1 && analysis.testing.testFiles === 0 && !state.testGateBypassed) {
    failures.push("Baseline ticket requires testing.testFiles > 0 (or an audited user bypass).");
  }
  for (const reg of regressions) {
    failures.push(`Metric regressed since baseline: ${reg.label} (${reg.baseline} -> ${reg.current}).`);
  }
  for (const stepReg of stepDeltas.filter((item) => item.direction === "regressed")) {
    warnings.push(`Checkpoint delta regressed: ${stepReg.label} (${stepReg.baseline} -> ${stepReg.current}).`);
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
      if (targetTicket.type === "testing" && hasProdChanges && hasTestChanges) {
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
