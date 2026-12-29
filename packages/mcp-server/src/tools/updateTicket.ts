import path from "node:path";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import type { RepositoryAnalysis } from "../analyzers/types.js";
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

function validateTestFirstGate(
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

/**
 * Updates one incremental migration ticket status and optional note inside
 * <repoPath>/.migratemate (state.json, tasks.md, findings.md, and the ticket file),
 * enforces test-first baseline gates (logging explicit user bypasses in decisions.md),
 * and recalculates code metric deltas.
 */
export async function handleUpdateTicket(
  input: UpdateTicketInput,
  deps: UpdateTicketDeps = {}
): Promise<UpdateTicketOutput> {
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

  const gateResult = validateTestFirstGate(existingTicket, nextStatus, previousState, analysis, input.force, input.note);

  const nextState = refreshStateFromAnalysis(previousState, analysis, now);
  if (gateResult.bypassedByUser && gateResult.reason) {
    nextState.testGateBypassed = {
      decidedBy: "user",
      reason: gateResult.reason,
      timestamp: now,
      ticketId: existingTicket.id
    };
  }

  const ticket = nextState.tickets.find((entry) => entry.id.toUpperCase() === targetId)!;
  ticket.status = nextStatus;
  ticket.updatedAt = now;
  if (input.note && input.note.trim().length > 0) {
    const prefix = gateResult.bypassedByUser ? "[USER-DECISION: TEST-GATE-BYPASS] " : "";
    ticket.notes.push(`[${now.slice(0, 10)}] (${ticket.status}) ${prefix}${input.note.trim()}`);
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

  if (gateResult.bypassedByUser && gateResult.reason) {
    const decisionsFile = resolveReportFile(outputPath, { path: "decisions.md" });
    const existingDecisions = (await exists(decisionsFile)) ? await readFile(decisionsFile) : null;
    filesToWrite.push({
      path: "decisions.md",
      content: appendDecisionEntry(
        existingDecisions,
        nextState,
        `User decision: bypass test-first gate (${ticket.id})`,
        gateResult.reason,
        now.slice(0, 10)
      ),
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
