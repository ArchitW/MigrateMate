import path from "node:path";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import type { RepositoryAnalysis } from "../analyzers/types.js";
import type { OracleManifest } from "../oracles/oracleTypes.js";
import { assertMigrateMateOutput, resolveReportFile, writeReportFiles } from "../reports/reportWriter.js";
import {
  appendDecisionEntry,
  generateFindingsMarkdown,
  generateTasksMarkdown,
  generateTicketMarkdown,
  refreshStateFromAnalysis,
  type MetricDelta,
  type ProjectTicket,
  type ProjectWorkspaceState,
  type TicketStatus
} from "../reports/workspaceDocs.js";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { exists, readFile } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import type { UpdateTicketInput } from "./schemas.js";

export interface UpdateTicketOutput {
  repoPath: string;
  outputPath: string;
  ticket: ProjectTicket;
  metricDeltas: MetricDelta[];
  testGateBypassed?: ProjectWorkspaceState["testGateBypassed"];
  updatedFiles: string[];
}

export interface UpdateTicketDeps {
  analyze?: typeof analyzeRepository;
}

export function isPortTicket(ticket: ProjectTicket): boolean {
  return ticket.kind === "port";
}

export interface OracleQualificationResult {
  qualified: boolean;
  oracleId?: string;
  reason?: string;
}

/**
 * Checks whether a golden-master oracle qualifies to satisfy a port ticket's
 * test-first baseline requirement (per-ticket only; never sets global bypass).
 */
export async function checkQualifyingOracle(
  outputPath: string,
  oracleId: string | undefined
): Promise<OracleQualificationResult> {
  if (!oracleId || oracleId.trim().length === 0) {
    return { qualified: false, reason: "No oracleId specified for this port ticket." };
  }
  const trimmed = oracleId.trim();
  if (trimmed.includes("<") || trimmed.includes(">")) {
    return { qualified: false, oracleId: trimmed, reason: `Oracle ID "${trimmed}" is an unresolved placeholder.` };
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(trimmed)) {
    return { qualified: false, oracleId: trimmed, reason: `Oracle ID "${trimmed}" is invalid.` };
  }

  const manifestPath = path.join(outputPath, "oracles", trimmed, "manifest.json");
  if (!(await exists(manifestPath))) {
    return { qualified: false, oracleId: trimmed, reason: `Oracle manifest not found at ${manifestPath}.` };
  }

  let manifest: OracleManifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath)) as OracleManifest;
  } catch {
    return { qualified: false, oracleId: trimmed, reason: `Oracle manifest "${trimmed}" is unreadable or corrupt.` };
  }

  if (manifest.schemaVersion !== "1") {
    return { qualified: false, oracleId: trimmed, reason: `Oracle manifest "${trimmed}" has unsupported schemaVersion.` };
  }
  if (!manifest.stability?.stable) {
    return { qualified: false, oracleId: trimmed, reason: `Oracle "${trimmed}" is marked unstable.` };
  }
  if (manifest.timedOut || manifest.stdoutTruncated || manifest.stderrTruncated) {
    return { qualified: false, oracleId: trimmed, reason: `Oracle "${trimmed}" timed out or was truncated.` };
  }
  if (manifest.exitCode !== 0) {
    return {
      qualified: false,
      oracleId: trimmed,
      reason: `Oracle "${trimmed}" blesses a failing command (exitCode=${String(manifest.exitCode)}).`
    };
  }
  if ((manifest.stdoutBytes ?? 0) === 0 && (manifest.stderrBytes ?? 0) === 0) {
    return { qualified: false, oracleId: trimmed, reason: `Oracle "${trimmed}" has empty output on both streams.` };
  }
  if (manifest.git?.dirty) {
    return {
      qualified: false,
      oracleId: trimmed,
      reason: `Oracle "${trimmed}" was captured on a dirty git tree (not reproducible before first change).`
    };
  }
  return { qualified: true, oracleId: trimmed };
}

function validateUpgradeTestFirstGate(
  ticket: ProjectTicket,
  nextStatus: TicketStatus,
  state: ProjectWorkspaceState,
  analysis: RepositoryAnalysis,
  force: boolean,
  note?: string
): { bypassedByUser: boolean; reason?: string } {
  const baselineTicket = state.tickets.find((entry) => entry.order === 1);
  const isCompletingBaseline = ticket.order === 1 && nextStatus === "done" && analysis.testing.testFiles === 0;
  const blockedByBaseline =
    ticket.order > 1 &&
    (nextStatus === "in_progress" || nextStatus === "done") &&
    baselineTicket !== undefined &&
    baselineTicket.status !== "done" &&
    analysis.testing.testFiles === 0 &&
    !state.testGateBypassed;

  if (!isCompletingBaseline && !blockedByBaseline) {
    return { bypassedByUser: false };
  }

  const trimmedNote = note?.trim() ?? "";
  if (force && trimmedNote.length >= 5) {
    return { bypassedByUser: true, reason: trimmedNote };
  }

  if (isCompletingBaseline) {
    throw new MigrateMateError(
      ERROR_CODES.TEST_GATE_FAILED,
      `Test-first gate failed: ${ticket.id} cannot be marked 'done' while testing.testFiles is 0. Add characterization or unit tests first, or pass force=true with a note explaining your decision to bypass tests.`,
      { ticketId: ticket.id, testFiles: analysis.testing.testFiles }
    );
  }

  if (baselineTicket) {
    throw new MigrateMateError(
      ERROR_CODES.TEST_GATE_FAILED,
      `Test-first gate failed: cannot move ${ticket.id} to '${nextStatus}' while baseline ticket ${baselineTicket.id} is '${baselineTicket.status}' and testing.testFiles is 0. Complete ${baselineTicket.id} with tests first, or pass force=true with a note recording your decision to bypass tests.`,
      {
        ticketId: ticket.id,
        baselineTicketId: baselineTicket.id,
        baselineStatus: baselineTicket.status,
        testFiles: analysis.testing.testFiles
      }
    );
  }
  return { bypassedByUser: false };
}

function checkPortPhaseOrdering(
  ticket: ProjectTicket,
  nextStatus: TicketStatus,
  state: ProjectWorkspaceState
): { violated: boolean; reason?: string } {
  if (nextStatus !== "done" || !ticket.unitId || !ticket.phase) {
    return { violated: false };
  }
  if (ticket.phase === "cutover") {
    const dualRun = state.tickets.find(
      (t) => t.kind === "port" && t.unitId === ticket.unitId && t.phase === "dual-run"
    );
    if (dualRun && dualRun.status !== "done") {
      return {
        violated: true,
        reason: `Phase ordering failed: cannot complete cutover ticket ${ticket.id} before dual-run ticket ${dualRun.id} is 'done' (currently '${dualRun.status}').`
      };
    }
  }
  if (ticket.phase === "decommission") {
    const cutover = state.tickets.find(
      (t) => t.kind === "port" && t.unitId === ticket.unitId && t.phase === "cutover"
    );
    if (cutover && cutover.status !== "done") {
      return {
        violated: true,
        reason: `Phase ordering failed: cannot complete decommission ticket ${ticket.id} before cutover ticket ${cutover.id} is 'done' (currently '${cutover.status}').`
      };
    }
  }
  return { violated: false };
}

/**
 * Updates one incremental migration ticket status and optional note inside
 * <repoPath>/.migratemate (state.json, tasks.md, findings.md, and the ticket file),
 * enforces test-first baseline gates (logging explicit user bypasses in decisions.md),
 * and recalculates code metric deltas. Port tickets use per-ticket qualifying-oracle
 * satisfaction and phase-ordering checks without ever mutating state.testGateBypassed.
 */
export async function handleUpdateTicket(
  input: UpdateTicketInput,
  deps: UpdateTicketDeps = {}
): Promise<UpdateTicketOutput> {
  // Reject any attempt to mutate ticket kind even if a caller bypasses zod strict validation.
  if ("kind" in (input as Record<string, unknown>)) {
    throw new MigrateMateError(
      ERROR_CODES.INVALID_INPUT,
      "Ticket kind cannot be changed via update_ticket; kind is set only by generate_port_plan."
    );
  }

  const repoPath = await resolveRepoPath(input.repoPath);
  const outputPathInput = input.outputPath ?? ".migratemate";
  const outputPath = assertMigrateMateOutput(repoPath, outputPathInput);
  const stateFile = resolveReportFile(outputPath, { path: "state.json" });

  if (!(await exists(stateFile))) {
    throw new MigrateMateError(
      ERROR_CODES.WORKSPACE_STATE_MISSING,
      `No workspace state exists at ${stateFile}. Run generate_report first to initialize project tasks and tickets.`,
      { repoPath, outputPath }
    );
  }

  const previousState = JSON.parse(await readFile(stateFile)) as ProjectWorkspaceState;
  const targetId = input.ticketId.trim().toUpperCase();
  const existingTicket = previousState.tickets.find((entry) => entry.id.toUpperCase() === targetId);
  if (!existingTicket) {
    throw new MigrateMateError(
      ERROR_CODES.TICKET_NOT_FOUND,
      `Ticket "${input.ticketId}" was not found in ${path.basename(stateFile)}.`,
      { ticketId: input.ticketId, availableTickets: previousState.tickets.map((entry) => entry.id) }
    );
  }

  const analyze = deps.analyze ?? analyzeRepository;
  const analysis = await analyze(repoPath);
  const now = new Date().toISOString();
  const nextStatus = input.status as TicketStatus;
  const trimmedNote = input.note?.trim() ?? "";

  const decisionEntries: Array<{ title: string; body: string }> = [];
  let upgradeBypass: { bypassedByUser: boolean; reason?: string } = { bypassedByUser: false };
  let portSatisfiedOracleId: string | undefined;
  let portBypassLabel: string | undefined;

  if (isPortTicket(existingTicket)) {
    // 1. Test-first gate for port tickets (per-ticket only; NEVER sets state.testGateBypassed).
    const needsBaseline =
      (nextStatus === "in_progress" || nextStatus === "done") &&
      analysis.testing.testFiles === 0 &&
      !existingTicket.portTestFirstSatisfied;
    if (needsBaseline) {
      const candidateOracleId = input.oracleId ?? existingTicket.oracleId;
      const qualification = await checkQualifyingOracle(outputPath, candidateOracleId);
      if (qualification.qualified && qualification.oracleId) {
        portSatisfiedOracleId = qualification.oracleId;
        decisionEntries.push({
          title: `Port test-first satisfied by golden master (${existingTicket.id}, ${qualification.oracleId})`,
          body: `Qualifying oracle \`${qualification.oracleId}\` (stable, non-empty, exit 0, clean git state) satisfied test-first gate for port ticket ${existingTicket.id} only. Workspace-global testGateBypassed was NOT set.`
        });
      } else if (input.force && trimmedNote.length >= 5) {
        portBypassLabel = "PORT-TEST-FIRST-BYPASS";
        decisionEntries.push({
          title: `User decision: bypass port test-first gate (${existingTicket.id})`,
          body: trimmedNote
        });
      } else {
        throw new MigrateMateError(
          ERROR_CODES.TEST_GATE_FAILED,
          `Port test-first gate failed for ${existingTicket.id}: ${qualification.reason ?? "No qualifying golden master."} Capture a qualifying oracle via capture_golden_master, pass oracleId, or use force=true with a note (>= 5 chars).`,
          { ticketId: existingTicket.id, oracleId: candidateOracleId, reason: qualification.reason }
        );
      }
    }

    // 2. Phase ordering gate for port tickets.
    const phaseCheck = checkPortPhaseOrdering(existingTicket, nextStatus, previousState);
    if (phaseCheck.violated) {
      if (input.force && trimmedNote.length >= 5) {
        portBypassLabel = portBypassLabel ? `${portBypassLabel}, PORT-PHASE-ORDER-BYPASS` : "PORT-PHASE-ORDER-BYPASS";
        decisionEntries.push({
          title: `User decision: bypass port phase-ordering gate (${existingTicket.id}, ${existingTicket.phase})`,
          body: trimmedNote
        });
      } else {
        throw new MigrateMateError(
          ERROR_CODES.TEST_GATE_FAILED,
          `${phaseCheck.reason} Complete the prerequisite phase first, or pass force=true with a note (>= 5 chars) recording your bypass decision.`,
          { ticketId: existingTicket.id, unitId: existingTicket.unitId, phase: existingTicket.phase }
        );
      }
    }
  } else {
    upgradeBypass = validateUpgradeTestFirstGate(
      existingTicket,
      nextStatus,
      previousState,
      analysis,
      input.force,
      input.note
    );
    if (upgradeBypass.bypassedByUser && upgradeBypass.reason) {
      decisionEntries.push({
        title: `User decision: bypass test-first gate (${existingTicket.id})`,
        body: upgradeBypass.reason
      });
    }
  }

  const nextState = refreshStateFromAnalysis(previousState, analysis, now);
  if (upgradeBypass.bypassedByUser && upgradeBypass.reason) {
    nextState.testGateBypassed = {
      decidedBy: "user",
      reason: upgradeBypass.reason,
      timestamp: now,
      ticketId: existingTicket.id
    };
  }

  const ticket = nextState.tickets.find((entry) => entry.id.toUpperCase() === targetId)!;
  ticket.status = nextStatus;
  ticket.updatedAt = now;
  if (portSatisfiedOracleId) {
    ticket.oracleId = portSatisfiedOracleId;
    ticket.portTestFirstSatisfied = {
      oracleId: portSatisfiedOracleId,
      satisfiedAt: now,
      ticketId: ticket.id
    };
  } else if (isPortTicket(ticket) && input.oracleId && !input.oracleId.includes("<")) {
    ticket.oracleId = input.oracleId.trim();
  }

  if (input.note && trimmedNote.length > 0) {
    const prefix = upgradeBypass.bypassedByUser
      ? "[USER-DECISION: TEST-GATE-BYPASS] "
      : portBypassLabel
        ? `[USER-DECISION: ${portBypassLabel}] `
        : "";
    ticket.notes.push(`[${now.slice(0, 10)}] (${ticket.status}) ${prefix}${trimmedNote}`);
  }

  const filesToWrite: Array<{
    path: string;
    content: string;
    type: "state" | "tasks" | "findings" | "tickets" | "decisions";
  }> = [
    { path: "state.json", content: JSON.stringify(nextState, null, 2) + "\n", type: "state" },
    { path: "tasks.md", content: generateTasksMarkdown(nextState), type: "tasks" },
    {
      path: "findings.md",
      content: generateFindingsMarkdown(analysis, nextState.findings, nextState.metricDeltas),
      type: "findings"
    },
    { path: ticket.path, content: generateTicketMarkdown(ticket, nextState.preconditions), type: "tickets" }
  ];

  if (decisionEntries.length > 0) {
    const decisionsFile = resolveReportFile(outputPath, { path: "decisions.md" });
    let decisionsContent = (await exists(decisionsFile)) ? await readFile(decisionsFile) : null;
    for (const entry of decisionEntries) {
      decisionsContent = appendDecisionEntry(decisionsContent, nextState, entry.title, entry.body, now.slice(0, 10));
    }
    filesToWrite.push({
      path: "decisions.md",
      content: decisionsContent!,
      type: "decisions"
    });
  }

  const written = await writeReportFiles(repoPath, outputPathInput, filesToWrite, true);

  return {
    repoPath,
    outputPath,
    ticket,
    metricDeltas: nextState.metricDeltas,
    ...(nextState.testGateBypassed ? { testGateBypassed: nextState.testGateBypassed } : {}),
    updatedFiles: written.map((entry) => entry.path)
  };
}
