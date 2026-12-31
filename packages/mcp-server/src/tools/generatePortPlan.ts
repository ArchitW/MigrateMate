import path from "node:path";
import { analyzeBehavioralHistory } from "../analyzers/gitBehavioralAnalyzer.js";
import { analyzeDependencyGraph } from "../analyzers/dependencyGraphAnalyzer.js";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import { generatePortPlan, type PortPlanOutput, type PortTicketDraft } from "../planning/portPlanner.js";
import { assertMigrateMateOutput, writeReportFiles, type ReportFileInput } from "../reports/reportWriter.js";
import {
  buildFindings,
  computeMetricDeltas,
  generateTasksMarkdown,
  refreshStateFromAnalysis,
  summarizeMetrics,
  type ProjectTicket,
  type ProjectWorkspaceState
} from "../reports/workspaceDocs.js";
import { exists, readFile } from "../utils/fs.js";
import type { GeneratePortPlanInput } from "./schemas.js";

export interface GeneratePortPlanDeps {
  analyze?: typeof analyzeRepository;
  mapGraph?: typeof analyzeDependencyGraph;
  analyzeHistory?: typeof analyzeBehavioralHistory;
}

export interface GeneratePortPlanToolOutput extends PortPlanOutput {
  outputPath: string;
  writtenFiles: string[];
}

function buildPortProjectTicket(
  draft: PortTicketDraft,
  index: number,
  now: string,
  existing?: ProjectTicket
): ProjectTicket {
  const preserveOracleId =
    existing?.oracleId && !existing.oracleId.includes("<") && !existing.oracleId.includes(">")
      ? existing.oracleId
      : draft.oracleId;
  return {
    id: draft.id,
    order: 1000 + index,
    title: draft.title,
    type: draft.phase === "decommission" ? "shim-cleanup" : "architecture",
    risk: "high",
    status: existing?.status ?? "todo",
    path: draft.path,
    recipeIds: [],
    actions: [`Port unit \`${draft.unitId}\` (${draft.phase}) following \`${draft.path}\`.`],
    validation: [`verify_equivalence(oracleId: "${preserveOracleId}")`],
    exitCriteria: [...draft.exitCriteria],
    rollback: `Switch back to the legacy \`${draft.unitId}\` implementation.`,
    notes: existing ? [...existing.notes] : [],
    updatedAt: existing?.updatedAt ?? now,
    kind: "port",
    unitId: draft.unitId,
    boundaryKind: draft.boundaryKind,
    phase: draft.phase,
    oracleId: preserveOracleId,
    ...(existing?.portTestFirstSatisfied ? { portTestFirstSatisfied: existing.portTestFirstSatisfied } : {})
  };
}

/**
 * Generates a deterministic port-map plan (port-map.md, draft boundary
 * contracts, and oracle-based P-XXX port tickets) under <repoPath>/.migratemate/.
 * Also persists P-XXX entries into state.json (and tasks.md) so update_ticket
 * and verify_checkpoint can track port tickets while preserving existing T-XXX
 * and P-XXX progress. Executes NO commands and never modifies repo files outside .migratemate/.
 */
export async function handleGeneratePortPlan(
  input: GeneratePortPlanInput,
  deps: GeneratePortPlanDeps = {}
): Promise<GeneratePortPlanToolOutput> {
  const analyze = deps.analyze ?? analyzeRepository;
  const mapGraph = deps.mapGraph ?? analyzeDependencyGraph;
  const analyzeHistory = deps.analyzeHistory ?? analyzeBehavioralHistory;

  const analysis = await analyze(input.repoPath);
  const outputPath = assertMigrateMateOutput(analysis.repoPath, ".migratemate");
  const graph = await mapGraph(analysis.repoPath);
  const behavioral = await analyzeHistory(analysis.repoPath);
  const sourceEcosystem = input.sourceEcosystem ?? analysis.ecosystem;

  const plan = await generatePortPlan({
    analysis,
    graph,
    behavioral,
    sourceEcosystem,
    targetEcosystem: input.targetEcosystem,
    strategy: input.strategy,
    unitGranularity: input.unitGranularity
  });

  const now = new Date().toISOString();
  const statePath = path.join(outputPath, "state.json");
  let previousState: ProjectWorkspaceState | null = null;
  if (await exists(statePath)) {
    try {
      previousState = JSON.parse(await readFile(statePath)) as ProjectWorkspaceState;
    } catch {
      previousState = null;
    }
  }

  const existingPortByKey = new Map<string, ProjectTicket>();
  const nonPortTickets: ProjectTicket[] = [];
  for (const ticket of previousState?.tickets ?? []) {
    if (ticket.kind === "port") {
      if (ticket.unitId && ticket.phase) {
        existingPortByKey.set(`${ticket.unitId}::${ticket.phase}`, ticket);
      }
      existingPortByKey.set(ticket.id.toUpperCase(), ticket);
    } else {
      nonPortTickets.push(ticket);
    }
  }

  const portTickets = plan.tickets.map((draft, index) => {
    const existing =
      existingPortByKey.get(`${draft.unitId}::${draft.phase}`) ??
      existingPortByKey.get(draft.id.toUpperCase());
    return buildPortProjectTicket(draft, index, now, existing);
  });

  let nextState: ProjectWorkspaceState;
  if (previousState) {
    const refreshed = refreshStateFromAnalysis(previousState, analysis, now);
    nextState = {
      ...refreshed,
      tickets: [...nonPortTickets, ...portTickets]
    };
  } else {
    const metrics = summarizeMetrics(analysis);
    const projectName =
      analysis.projectName ?? analysis.packageJson?.name ?? path.basename(analysis.repoPath) ?? "project";
    nextState = {
      schemaVersion: "0.1",
      repoPath: analysis.repoPath,
      projectName,
      ecosystems: [...analysis.ecosystems],
      overallRisk: analysis.summary.overallRisk,
      strategy: input.strategy,
      preconditions: [],
      updatedAt: now,
      baselineMetrics: metrics,
      currentMetrics: metrics,
      metricDeltas: computeMetricDeltas(metrics, metrics),
      findings: buildFindings(analysis, []),
      tickets: portTickets
    };
  }

  const files: ReportFileInput[] = [
    { path: "port-map.md", content: plan.markdown, type: "port-map" },
    ...plan.contractFiles.map((c) => ({ path: c.path, content: c.content, type: "contracts" as const })),
    ...plan.tickets.map((t) => ({ path: t.path, content: t.markdown, type: "tickets" as const })),
    { path: "state.json", content: JSON.stringify(nextState, null, 2) + "\n", type: "state" },
    { path: "tasks.md", content: generateTasksMarkdown(nextState), type: "tasks" }
  ];

  const written = await writeReportFiles(analysis.repoPath, ".migratemate", files, true);
  return {
    ...plan,
    outputPath,
    writtenFiles: written.map((w) => w.path)
  };
}
