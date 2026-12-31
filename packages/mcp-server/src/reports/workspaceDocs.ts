import type { RepositoryAnalysis } from "../analyzers/types.js";
import type {
  MigrationPlanOutput,
  MigrationPlanStepType,
  PainCategory,
  PlanRisk
} from "../planning/types.js";
import type { MissingSkill } from "../skills/skillTypes.js";

export type TicketStatus = "todo" | "in_progress" | "done" | "blocked";
export type TicketKind = "upgrade" | "port";
export type PortPhase = "dual-run" | "cutover" | "decommission";
export type DeltaDirection = "improved" | "regressed" | "unchanged";

export interface PortTestFirstRecord {
  oracleId: string;
  satisfiedAt: string;
  ticketId: string;
}

export interface MetricSummary {
  scannedFiles: number;
  testFiles: number;
  sqlConcatenation: number;
  unguardedRedirects: number;
  hardcodedSecrets: number;
  xssSinks: number;
  deprecatedRuntimeApis: number;
  errorSuppression: number;
  webrootClutter: number;
}

export interface MetricDelta {
  metric: Exclude<keyof MetricSummary, "scannedFiles">;
  label: string;
  baseline: number;
  current: number;
  delta: number;
  direction: DeltaDirection;
}

export interface ProjectFinding {
  id: string;
  title: string;
  area: string;
  severity: PlanRisk;
  summary: string;
  evidence: string[];
}

export interface ProjectTicket {
  id: string;
  order: number;
  title: string;
  type: MigrationPlanStepType;
  risk: PlanRisk;
  painCategory?: PainCategory;
  status: TicketStatus;
  path: string;
  recipeIds: string[];
  actions: string[];
  validation: string[];
  exitCriteria?: string[];
  rollback: string;
  notes: string[];
  updatedAt: string;
  kind?: TicketKind;
  unitId?: string;
  boundaryKind?: string;
  phase?: PortPhase;
  oracleId?: string;
  portTestFirstSatisfied?: PortTestFirstRecord;
}

export interface TestGateBypassRecord {
  decidedBy: "user";
  reason: string;
  timestamp: string;
  ticketId: string;
}

export interface ProjectWorkspaceState {
  schemaVersion: string;
  repoPath: string;
  projectName: string;
  ecosystems: string[];
  overallRisk: PlanRisk;
  strategy: string;
  preconditions: string[];
  updatedAt: string;
  testGateBypassed?: TestGateBypassRecord;
  baselineMetrics: MetricSummary;
  currentMetrics: MetricSummary;
  metricDeltas: MetricDelta[];
  findings: ProjectFinding[];
  tickets: ProjectTicket[];
}

const STATUS_CHECKBOX: Record<TicketStatus, string> = {
  todo: "[ ]",
  in_progress: "[~]",
  done: "[x]",
  blocked: "[!]"
};

const DELTA_SPECS: Array<{
  metric: Exclude<keyof MetricSummary, "scannedFiles">;
  label: string;
  higherIsBetter: boolean;
}> = [
  { metric: "testFiles", label: "Application test files", higherIsBetter: true },
  { metric: "sqlConcatenation", label: "SQL concatenation sites", higherIsBetter: false },
  { metric: "unguardedRedirects", label: "Unguarded redirects", higherIsBetter: false },
  { metric: "hardcodedSecrets", label: "Hardcoded secrets", higherIsBetter: false },
  { metric: "xssSinks", label: "XSS output sinks", higherIsBetter: false },
  { metric: "deprecatedRuntimeApis", label: "Deprecated runtime APIs", higherIsBetter: false },
  { metric: "errorSuppression", label: "Silent error suppressions", higherIsBetter: false },
  { metric: "webrootClutter", label: "Webroot clutter / backup files", higherIsBetter: false }
];

/**
 * Extracts compact integer metric counts from RepositoryAnalysis.
 */
export function summarizeMetrics(analysis: RepositoryAnalysis): MetricSummary {
  const m = analysis.metrics;
  return {
    scannedFiles: m?.scannedFiles ?? 0,
    testFiles: analysis.testing.testFiles,
    sqlConcatenation: m?.sqlConcatenation.count ?? 0,
    unguardedRedirects: m?.unguardedRedirects.count ?? 0,
    hardcodedSecrets: m?.hardcodedSecrets.count ?? 0,
    xssSinks: m?.xssSinks.count ?? 0,
    deprecatedRuntimeApis: m?.deprecatedRuntimeApis.count ?? 0,
    errorSuppression: m?.errorSuppression.count ?? 0,
    webrootClutter: m?.webrootClutter.count ?? 0
  };
}

/**
 * Computes baseline-vs-current metric deltas and whether each metric improved.
 */
export function computeMetricDeltas(baseline: MetricSummary, current: MetricSummary): MetricDelta[] {
  return DELTA_SPECS.map((spec) => {
    const baseVal = baseline[spec.metric];
    const currVal = current[spec.metric];
    const delta = currVal - baseVal;
    let direction: DeltaDirection = "unchanged";
    if (delta !== 0) {
      const improved = spec.higherIsBetter ? delta > 0 : delta < 0;
      direction = improved ? "improved" : "regressed";
    }
    return {
      metric: spec.metric,
      label: spec.label,
      baseline: baseVal,
      current: currVal,
      delta,
      direction
    };
  });
}

/**
 * Converts a ticket title into a lowercase URL/filename-safe slug.
 */
export function slugifyTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "step";
}

/**
 * Builds structured repository findings from detected risks and skill gaps.
 */
export function buildFindings(analysis: RepositoryAnalysis, missingSkills: MissingSkill[]): ProjectFinding[] {
  const findings: ProjectFinding[] = [];
  let counter = 1;

  for (const risk of analysis.risks) {
    findings.push({
      id: `F-${String(counter++).padStart(3, "0")}`,
      title: risk.title,
      area: risk.id,
      severity: risk.severity,
      summary: risk.evidence[0] ?? risk.title,
      evidence: risk.evidence
    });
  }

  if (missingSkills.length > 0) {
    findings.push({
      id: `F-${String(counter++).padStart(3, "0")}`,
      title: "Uncovered dependencies missing dedicated skills",
      area: "skills-coverage",
      severity: "low",
      summary: `${missingSkills.length} dependency item(s) have no matching skill yet.`,
      evidence: missingSkills.slice(0, 10).map((item) => `${item.dependency} (${item.version}, ${item.dependencyType})`)
    });
  }

  return findings;
}

function parseTicketNumber(id: string): number {
  const match = /^T-(\d+)$/i.exec(id.trim());
  return match?.[1] ? Number.parseInt(match[1], 10) : 0;
}

/**
 * Converts migration plan steps into incremental ticket records while keeping
 * existing ticket IDs, statuses, notes, and completed historical baseline tickets stable.
 */
export function buildTickets(
  plan: MigrationPlanOutput,
  previousState?: ProjectWorkspaceState | null,
  timestamp = new Date().toISOString()
): ProjectTicket[] {
  const previousTickets = previousState?.tickets ?? [];
  if (previousTickets.length === 0) {
    return plan.steps.map((step) => {
      const id = `T-${String(step.order).padStart(3, "0")}`;
      return {
        id,
        order: step.order,
        title: step.title,
        type: step.type,
        risk: step.risk,
        ...(step.painCategory ? { painCategory: step.painCategory } : {}),
        status: "todo",
        path: `tickets/${id}-${slugifyTitle(step.title)}.md`,
        recipeIds: [...step.recipeIds],
        actions: [...step.actions],
        validation: [...step.validation],
        ...(step.exitCriteria ? { exitCriteria: [...step.exitCriteria] } : {}),
        rollback: step.rollback,
        notes: [],
        updatedAt: timestamp
      };
    });
  }

  const previousByTitle = new Map<string, ProjectTicket>();
  let maxNumber = 0;
  for (const existing of previousTickets) {
    previousByTitle.set(existing.title.toLowerCase(), existing);
    maxNumber = Math.max(maxNumber, parseTicketNumber(existing.id));
  }

  const matchedIds = new Set<string>();
  const currentTickets: ProjectTicket[] = [];

  for (const step of plan.steps) {
    const existing = previousByTitle.get(step.title.toLowerCase());
    if (existing) {
      matchedIds.add(existing.id);
      currentTickets.push({
        id: existing.id,
        order: parseTicketNumber(existing.id) || step.order,
        title: step.title,
        type: step.type,
        risk: step.risk,
        ...(step.painCategory ? { painCategory: step.painCategory } : {}),
        status: existing.status,
        path: existing.path,
        recipeIds: [...step.recipeIds],
        actions: [...step.actions],
        validation: [...step.validation],
        ...(step.exitCriteria ? { exitCriteria: [...step.exitCriteria] } : {}),
        rollback: step.rollback,
        notes: [...existing.notes],
        updatedAt: existing.updatedAt,
        ...(existing.kind ? { kind: existing.kind } : {}),
        ...(existing.unitId ? { unitId: existing.unitId } : {}),
        ...(existing.boundaryKind ? { boundaryKind: existing.boundaryKind } : {}),
        ...(existing.phase ? { phase: existing.phase } : {}),
        ...(existing.oracleId ? { oracleId: existing.oracleId } : {}),
        ...(existing.portTestFirstSatisfied ? { portTestFirstSatisfied: existing.portTestFirstSatisfied } : {})
      });
    } else {
      maxNumber += 1;
      const id = `T-${String(maxNumber).padStart(3, "0")}`;
      currentTickets.push({
        id,
        order: maxNumber,
        title: step.title,
        type: step.type,
        risk: step.risk,
        ...(step.painCategory ? { painCategory: step.painCategory } : {}),
        status: "todo",
        path: `tickets/${id}-${slugifyTitle(step.title)}.md`,
        recipeIds: [...step.recipeIds],
        actions: [...step.actions],
        validation: [...step.validation],
        ...(step.exitCriteria ? { exitCriteria: [...step.exitCriteria] } : {}),
        rollback: step.rollback,
        notes: [],
        updatedAt: timestamp
      });
    }
  }

  // Keep completed/active/blocked historical tickets (such as completed baseline T-001)
  // AND all port tickets (kind === "port") intact, and always place final validation last.
  const retainedHistorical = previousTickets.filter(
    (existing) => !matchedIds.has(existing.id) && (existing.kind === "port" || existing.status !== "todo")
  );

  return [...retainedHistorical, ...currentTickets].sort((a, b) => {
    const portA = a.kind === "port" ? 1 : 0;
    const portB = b.kind === "port" ? 1 : 0;
    if (portA !== portB) return portA - portB;
    if (a.type === "validation" && b.type !== "validation") return 1;
    if (b.type === "validation" && a.type !== "validation") return -1;
    return a.order - b.order;
  });
}

/**
 * Builds the complete serializable checkpoint state for a repository workspace,
 * preserving baseline metrics captured on the initial run.
 */
export function buildWorkspaceState(
  analysis: RepositoryAnalysis,
  plan: MigrationPlanOutput,
  missingSkills: MissingSkill[],
  previousState?: ProjectWorkspaceState | null,
  timestamp = new Date().toISOString()
): ProjectWorkspaceState {
  const projectName = analysis.projectName ?? analysis.packageJson?.name ?? analysis.repoPath.split(/[\\/]/).pop() ?? "project";
  const currentMetrics = summarizeMetrics(analysis);
  const baselineMetrics = previousState?.baselineMetrics ?? currentMetrics;
  return {
    schemaVersion: "0.1",
    repoPath: analysis.repoPath,
    projectName,
    ecosystems: [...analysis.ecosystems],
    overallRisk: analysis.summary.overallRisk,
    strategy: plan.strategy,
    preconditions: [...plan.preconditions],
    updatedAt: timestamp,
    ...(previousState?.testGateBypassed ? { testGateBypassed: previousState.testGateBypassed } : {}),
    baselineMetrics,
    currentMetrics,
    metricDeltas: computeMetricDeltas(baselineMetrics, currentMetrics),
    findings: buildFindings(analysis, missingSkills),
    tickets: buildTickets(plan, previousState, timestamp)
  };
}

/**
 * Refreshes currentMetrics, metricDeltas, overallRisk, and risk findings on an
 * existing workspace state from a fresh RepositoryAnalysis.
 */
export function refreshStateFromAnalysis(
  state: ProjectWorkspaceState,
  analysis: RepositoryAnalysis,
  timestamp = new Date().toISOString()
): ProjectWorkspaceState {
  const currentMetrics = summarizeMetrics(analysis);
  const baselineMetrics = state.baselineMetrics ?? currentMetrics;
  return {
    ...state,
    overallRisk: analysis.summary.overallRisk,
    updatedAt: timestamp,
    baselineMetrics,
    currentMetrics,
    metricDeltas: computeMetricDeltas(baselineMetrics, currentMetrics),
    findings: buildFindings(analysis, [])
  };
}

/**
 * Renders findings.md from detected repository findings and baseline-vs-current metric deltas.
 */
export function generateFindingsMarkdown(
  analysis: RepositoryAnalysis,
  findings: ProjectFinding[],
  deltas: MetricDelta[] = []
): string {
  const lines: string[] = [
    "# Repository Findings",
    "",
    `- Repository: \`${analysis.repoPath}\``,
    `- Ecosystems: ${analysis.ecosystems.length > 0 ? analysis.ecosystems.join(", ") : "general"}`,
    `- Overall risk: ${analysis.summary.overallRisk}`,
    ""
  ];

  const effectiveDeltas =
    deltas.length > 0
      ? deltas
      : computeMetricDeltas(summarizeMetrics(analysis), summarizeMetrics(analysis));

  lines.push("## Code Metrics & Delta", "", "| Metric | Baseline | Current | Delta | Status |", "|---|---|---|---|---|");
  for (const item of effectiveDeltas) {
    const signedDelta = item.delta > 0 ? `+${item.delta}` : String(item.delta);
    lines.push(`| ${item.label} | ${item.baseline} | ${item.current} | ${signedDelta} | ${item.direction} |`);
  }
  lines.push("");

  if (findings.length === 0) {
    lines.push("No findings detected.", "");
    return lines.join("\n");
  }

  for (const finding of findings) {
    lines.push(`## ${finding.id}: ${finding.title}`, "");
    lines.push(`- Severity: ${finding.severity}`);
    lines.push(`- Area: \`${finding.area}\``);
    lines.push(`- Summary: ${finding.summary}`);
    if (finding.evidence.length > 0) {
      lines.push("", "**Evidence**", "");
      for (const item of finding.evidence) {
        lines.push(`- ${item}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n").trimEnd() + "\n";
}

/**
 * Renders tasks.md as a resumable checklist mapped to ticket files.
 */
export function generateTasksMarkdown(state: ProjectWorkspaceState): string {
  const doneCount = state.tickets.filter((ticket) => ticket.status === "done").length;
  const lines: string[] = [
    `# Migration Tasks for ${state.projectName}`,
    "",
    `Progress: ${doneCount}/${state.tickets.length} completed`,
    `Last updated: ${state.updatedAt}`
  ];

  if (state.testGateBypassed) {
    lines.push(
      `> **User Decision:** Test-first gate bypassed (${state.testGateBypassed.ticketId}, ${state.testGateBypassed.timestamp.slice(0, 10)}): ${state.testGateBypassed.reason}`
    );
  }
  lines.push("", "## Preconditions", "");

  for (const item of state.preconditions) {
    lines.push(`- ${item}`);
  }

  lines.push("", "## Tasks", "");
  for (const ticket of state.tickets) {
    const box = STATUS_CHECKBOX[ticket.status];
    lines.push(`- ${box} **${ticket.id}** ${ticket.title} (\`${ticket.status}\`, risk: ${ticket.risk}) — [ticket](${ticket.path})`);
    if (ticket.recipeIds.length > 0) {
      lines.push(`  - Recipes: ${ticket.recipeIds.join(", ")}`);
    }
    if (ticket.validation.length > 0) {
      lines.push(`  - Validation: \`${ticket.validation.join(" && ")}\``);
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}

/**
 * Renders a single ticket Markdown file under tickets/.
 */
export function generateTicketMarkdown(ticket: ProjectTicket, preconditions: string[]): string {
  const lines: string[] = [
    `# ${ticket.id}: ${ticket.title}`,
    "",
    `- Status: \`${ticket.status}\``,
    `- Type: ${ticket.type}`,
    `- Risk: ${ticket.risk}`,
    ...(ticket.painCategory ? [`- Pain category: ${ticket.painCategory}`] : []),
    `- Updated: ${ticket.updatedAt}`
  ];

  if (ticket.recipeIds.length > 0) {
    lines.push(`- Recipes: ${ticket.recipeIds.join(", ")}`);
  }

  if (preconditions.length > 0) {
    lines.push("", "## Preconditions", "");
    for (const item of preconditions) {
      lines.push(`- ${item}`);
    }
  }

  lines.push("", "## Actions", "");
  for (const action of ticket.actions) {
    lines.push(`- ${action}`);
  }

  lines.push("", "## Validation", "");
  for (const command of ticket.validation) {
    lines.push(`- \`${command}\``);
  }

  if (ticket.exitCriteria && ticket.exitCriteria.length > 0) {
    lines.push("", "## Exit Criteria", "");
    for (const criterion of ticket.exitCriteria) {
      lines.push(`- ${criterion}`);
    }
  }

  lines.push("", "## Rollback", "", ticket.rollback, "", "## Notes", "");
  if (ticket.notes.length === 0) {
    lines.push("- No session notes recorded yet.");
  } else {
    for (const note of ticket.notes) {
      lines.push(`- ${note}`);
    }
  }

  return lines.join("\n").trimEnd() + "\n";
}

/**
 * Renders decisions.md for recording project constraints and approved choices.
 */
export function generateDecisionsMarkdown(state: ProjectWorkspaceState): string {
  const lines: string[] = [
    `# Migration Decisions for ${state.projectName}`,
    "",
    `Last updated: ${state.updatedAt}`,
    "",
    "## Strategy & Baseline",
    "",
    `- Strategy: ${state.strategy}`,
    `- Ecosystems: ${state.ecosystems.length > 0 ? state.ecosystems.join(", ") : "general"}`,
    `- Overall risk: ${state.overallRisk}`,
    "",
    "## Decision Log",
    "",
    "| ID | Date | Decision | Rationale / Constraints |",
    "|---|---|---|---|",
    `| D-001 | ${state.updatedAt.slice(0, 10)} | Initialize incremental workspace | Track findings, tasks, tickets, and session checkpoints in .migratemate/ |`
  ];
  if (state.testGateBypassed) {
    lines.push(
      `| D-002 | ${state.testGateBypassed.timestamp.slice(0, 10)} | User decision: bypass test-first gate (${state.testGateBypassed.ticketId}) | ${state.testGateBypassed.reason.replace(/\|/g, "\\|").replace(/\r?\n/g, " ")} |`
    );
  }
  lines.push("");
  return lines.join("\n");
}

/**
 * Appends a decision entry to an existing decisions.md table while assigning
 * the next sequential D-XXX identifier.
 */
export function appendDecisionEntry(
  existingDecisionsMarkdown: string | null,
  state: ProjectWorkspaceState,
  decisionTitle: string,
  rationale: string,
  date = new Date().toISOString().slice(0, 10)
): string {
  const base = existingDecisionsMarkdown ?? generateDecisionsMarkdown({ ...state, testGateBypassed: undefined });
  const matches = [...base.matchAll(/\|\s*D-(\d+)\s*\|/gi)];
  const maxNum = matches.reduce((max, m) => Math.max(max, Number.parseInt(m[1] ?? "0", 10)), 0);
  const nextId = `D-${String(maxNum + 1).padStart(3, "0")}`;
  const cleanTitle = decisionTitle.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const cleanRationale = rationale.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const row = `| ${nextId} | ${date} | ${cleanTitle} | ${cleanRationale} |`;
  return base.trimEnd() + "\n" + row + "\n";
}
