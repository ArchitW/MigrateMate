import path from "node:path";
import type { DependencyGraphAnalysis } from "../analyzers/dependencyGraphAnalyzer.js";
import type { BehavioralAnalysis } from "../analyzers/gitBehavioralAnalyzer.js";
import { stripCCommentsAndDeadBlocks } from "../analyzers/c/cIncludeExtractor.js";
import type { RepositoryAnalysis } from "../analyzers/types.js";
import type { Ecosystem } from "../ecosystems.js";
import { getProfile, type ProfileDefinition } from "../profiles/index.js";
import { loadBundledRecipeIndex } from "../recipes/bundledRecipes.js";
import { exists, readFile } from "../utils/fs.js";

export type BoundaryKind = "ffi" | "module" | "sql" | "component" | "http" | "cli";
export type SupportTier =
  | "verified pair"
  | "profile-only heuristics"
  | "unsupported target — process-only plan";
export type PortStrategy = "strangler-fig" | "branch-by-abstraction";
export type UnitGranularity = "module" | "coarse";
export type PortPhaseName = "dual-run" | "cutover" | "decommission";

export interface PortPhase {
  phase: PortPhaseName;
  baselineRecipes: string[];
  oraclePlaceholder: string;
  actions: string[];
  exitCriteria: string[];
}

export interface PortUnit {
  id: string;
  name: string;
  rank: number;
  files: string[];
  fanIn: number;
  churn: number;
  evidenceSource: string;
  groupingReason: string;
  provisional: boolean;
  boundaryKind: BoundaryKind;
  boundaryContractPath: string;
  contractDraft: string;
  validationHints: string[];
  whyThisRank: string;
  phases: PortPhase[];
}

export interface PortTicketDraft {
  id: string;
  kind: "port";
  unitId: string;
  boundaryKind: BoundaryKind;
  phase: PortPhaseName;
  oracleId: string;
  title: string;
  path: string;
  exitCriteria: string[];
  markdown: string;
}

export interface PortPlanInput {
  analysis: RepositoryAnalysis;
  graph: DependencyGraphAnalysis;
  behavioral: BehavioralAnalysis;
  sourceEcosystem: string;
  targetEcosystem: string;
  strategy: PortStrategy;
  unitGranularity: UnitGranularity;
}

export interface PortPlanOutput {
  repoPath: string;
  sourceEcosystem: string;
  targetEcosystem: string;
  strategy: PortStrategy;
  unitGranularity: UnitGranularity;
  supportTier: SupportTier;
  supportTierReason: string;
  graphIncomplete: boolean;
  incompleteReasons: string[];
  units: PortUnit[];
  tickets: PortTicketDraft[];
  knownLimitations: string[];
  contractFiles: Array<{ path: string; content: string }>;
  markdown: string;
}

export const PORT_KNOWN_LIMITATIONS = [
  "Port tickets (P-XXX) use per-ticket qualifying-oracle test-first gates, oracle exit-criteria checks, and phase ordering via update_ticket and verify_checkpoint; metric regressions are warnings during a port.",
  "Boundary contracts are draft and unverified. This tool cannot verify ABI compatibility, struct layout, ownership, or type equivalence.",
  "This tool never executes commands and never fabricates target build/test commands. Replace every SUPPLY: placeholder manually."
] as const;

const KNOWN_LIMITATION_TEXT = PORT_KNOWN_LIMITATIONS[0];

const C_PROTO_REGEX =
  /^\s*(?:extern\s+)?(?:const\s+)?(?:unsigned\s+|signed\s+|struct\s+|enum\s+)?[A-Za-z_][A-Za-z0-9_*\s]*?\b([A-Za-z_][A-Za-z0-9_]*)\s*\(([^;{}]*)\)\s*;/gm;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "unit";
}

function inferBoundaryKind(sourceEcosystem: string): BoundaryKind {
  if (sourceEcosystem === "c" || sourceEcosystem === "cpp" || sourceEcosystem === "rust" || sourceEcosystem === "go") {
    return "ffi";
  }
  if (sourceEcosystem === "database") {
    return "sql";
  }
  return "module";
}

class UnionFind {
  private readonly parent = new Map<string, string>();
  find(x: string): string {
    let cur = this.parent.get(x) ?? x;
    if (!this.parent.has(x)) {
      this.parent.set(x, x);
      return x;
    }
    while (cur !== (this.parent.get(cur) ?? cur)) {
      cur = this.parent.get(cur) ?? cur;
    }
    this.parent.set(x, cur);
    return cur;
  }
  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra === rb) {
      return;
    }
    // Deterministic root selection.
    if (ra < rb) {
      this.parent.set(rb, ra);
    } else {
      this.parent.set(ra, rb);
    }
  }
}

async function extractCHeaderSignatures(repoPath: string, files: string[]): Promise<string[]> {
  const sigs: string[] = [];
  for (const file of files) {
    if (path.extname(file).toLowerCase() !== ".h") {
      continue;
    }
    const abs = path.join(repoPath, file);
    if (!(await exists(abs))) {
      continue;
    }
    try {
      const stripped = stripCCommentsAndDeadBlocks(await readFile(abs));
      for (const match of stripped.matchAll(C_PROTO_REGEX)) {
        const line = match[0].trim().replace(/\s+/g, " ");
        if (!line.startsWith("typedef") && !line.startsWith("return")) {
          sigs.push(`${file}: ${line}`);
        }
      }
    } catch {
      // Skip unreadable header files without failing the plan.
    }
  }
  return sigs.slice(0, 25);
}

function buildContractMarkdown(
  unit: { id: string; name: string; files: string[]; boundaryKind: BoundaryKind; provisional: boolean },
  signatures: string[],
  sourceEcosystem: string,
  targetEcosystem: string
): string {
  const lines: string[] = [
    `# Draft Boundary Contract: ${unit.name}`,
    "",
    "- **Status:** `draft, unverified`",
    `- **Boundary Kind:** \`${unit.boundaryKind}\``,
    `- **Direction:** \`${sourceEcosystem}\` -> \`${targetEcosystem}\``,
    `- **Provisional:** ${unit.provisional ? "yes (incomplete dependency graph)" : "no"}`,
    "- **Verification Warning:** This tool cannot verify ABI, struct layout, memory ownership, or type compatibility. Human review is mandatory before implementation.",
    "",
    "## Unit Files",
    "",
    ...unit.files.map((f) => `- \`${f}\``),
    "",
    "## Candidate Public Signatures",
    ""
  ];
  if (signatures.length > 0) {
    lines.push("```c", ...signatures, "```", "");
  } else {
    lines.push(
      "- `SUPPLY:` No public signatures extracted automatically for this unit. Define inputs, outputs, error conventions, and ownership/lifetime rules here.",
      ""
    );
  }
  lines.push(
    "## Required Human Decisions",
    "",
    "- [ ] Confirm error mapping across the boundary.",
    "- [ ] Confirm memory/resource ownership and lifetime (if `ffi`).",
    "- [ ] Confirm nondeterminism normalization rules for `capture_golden_master`.",
    "- [ ] Confirm rollback path survives cutover.",
    ""
  );
  return lines.join("\n").trimEnd() + "\n";
}

function buildPhases(
  unitId: string,
  sourceValidationHints: string[],
  targetEcosystem: string
): PortPhase[] {
  const oracleId = `<oracle-id-for-${unitId}>`;
  const targetSupply = `SUPPLY: target ${targetEcosystem} build/test command`;
  return [
    {
      phase: "dual-run",
      baselineRecipes: [
        "golden-master-approval-testing",
        "branch-by-abstraction",
        "dual-run-verification"
      ],
      oraclePlaceholder: oracleId,
      actions: [
        `Capture baseline behavior manually via capture_golden_master (oracle id: \`${oracleId}\`; requires user confirmation).`,
        "Introduce the draft boundary interface and implement the target slice alongside the legacy implementation.",
        `Run source validation (${sourceValidationHints[0]}) and target validation (${targetSupply}) side by side on identical inputs.`
      ],
      exitCriteria: [
        `verify_equivalence returns \`equivalent\` for oracle \`${oracleId}\` using frozen manifest normalizers.`,
        "Zero unexplained diffs across representative inputs."
      ]
    },
    {
      phase: "cutover",
      baselineRecipes: ["feature-flag-cutover"],
      oraclePlaceholder: oracleId,
      actions: [
        "Deploy the migrated unit turned off behind a reversible cutover switch.",
        "Ramp traffic incrementally while monitoring errors, latency, and domain invariants.",
        "Drill rollback (switch back to legacy path) once before reaching 100%."
      ],
      exitCriteria: [
        `verify_equivalence remains \`equivalent\` for oracle \`${oracleId}\` on the cutover path.`,
        "Rollback toggle restores legacy behavior cleanly without data loss."
      ]
    },
    {
      phase: "decommission",
      baselineRecipes: ["strangler-fig-migration"],
      oraclePlaceholder: oracleId,
      actions: [
        "After soak completes at 100% traffic, remove the retired legacy files, bridge shims, and temporary flags in a dedicated cleanup commit.",
        `Confirm final build passes (${targetSupply}) with zero active references to retired code.`
      ],
      exitCriteria: [
        `verify_equivalence returns \`equivalent\` for oracle \`${oracleId}\` after legacy removal.`,
        "Zero active callers reference the retired legacy unit."
      ]
    }
  ];
}

/**
 * Builds a deterministic, honest port-map plan from existing dependency graph,
 * behavioral churn, and ecosystem profile metadata. Never executes commands and
 * never fabricates target build/test invocations.
 */
export async function generatePortPlan(input: PortPlanInput): Promise<PortPlanOutput> {
  const { analysis, graph, behavioral, sourceEcosystem, targetEcosystem, strategy, unitGranularity } = input;
  const sourceProfile: ProfileDefinition | undefined = getProfile(sourceEcosystem);
  const targetProfile: ProfileDefinition | undefined = getProfile(targetEcosystem);

  let supportTier: SupportTier;
  let supportTierReason: string;
  // "verified pair" requires a status:"stable" kind:"port" recipe targeting targetEcosystem.
  // Draft port recipes (such as c99-to-rust before promotion) stay at "profile-only heuristics".
  const sourceIndex = sourceProfile ? loadBundledRecipeIndex(sourceEcosystem as Ecosystem) : null;
  const hasVerifiedPair = Boolean(
    sourceIndex?.recipes.some(
      (entry) =>
        entry.kind === "port" &&
        entry.status === "stable" &&
        entry.target?.name === targetEcosystem
    )
  );
  if (hasVerifiedPair) {
    supportTier = "verified pair";
    supportTierReason = `Verified stable port recipe with committed end-to-end evidence exists for "${sourceEcosystem}" -> "${targetEcosystem}".`;
  } else if (sourceProfile?.capabilities.dependencyGraph === "supported" && targetProfile) {
    supportTier = "profile-only heuristics";
    supportTierReason = `Source "${sourceEcosystem}" supports static dependency extraction; target "${targetEcosystem}" is a registered profile (no verified stable port recipe with committed end-to-end evidence exists yet).`;
  } else if (!targetProfile) {
    supportTier = "unsupported target — process-only plan";
    supportTierReason = `No profile exists for target "${targetEcosystem}". Plan uses stack-agnostic general baselines and SUPPLY placeholders.`;
  } else {
    supportTier = "unsupported target — process-only plan";
    supportTierReason = `Source "${sourceEcosystem}" lacks static dependency extraction; plan uses stack-agnostic general baselines and SUPPLY placeholders.`;
  }

  const incompleteReasons: string[] = [];
  if ((graph.unresolvedCount ?? 0) > 0) {
    incompleteReasons.push(`${graph.unresolvedCount} unresolved include(s) in dependency graph (macro or missing headers).`);
  }
  const hasIncludePathResolution = (graph.edgeDetails ?? []).some((e) => e.confidence === "include-path");
  if (hasIncludePathResolution) {
    incompleteReasons.push("Some C edges resolved heuristically via project -I include directories (include-path confidence).");
  }
  const graphIncomplete = incompleteReasons.length > 0;

  const filesWithUnresolved = new Set((graph.unresolved ?? []).map((u) => u.from));
  const filesWithIncludePath = new Set(
    (graph.edgeDetails ?? []).filter((e) => e.confidence === "include-path").map((e) => e.from)
  );

  // Build unique file set from dependency graph (or fallback placeholder for empty graphs).
  const fileSet = new Set<string>();
  for (const edge of graph.edges) {
    fileSet.add(edge.from);
    fileSet.add(edge.to);
  }
  for (const file of graph.entrypoints) fileSet.add(file);
  for (const file of graph.orphanCandidates) fileSet.add(file);
  for (const pair of graph.headerSourcePairs ?? []) {
    fileSet.add(pair.source);
    fileSet.add(pair.header);
  }
  const cExtensions = new Set([".c", ".h"]);
  const allFiles = [...fileSet]
    .filter((f) => sourceEcosystem !== "c" || cExtensions.has(path.extname(f).toLowerCase()))
    .sort();

  const inDegree = new Map<string, number>();
  for (const f of allFiles) inDegree.set(f, 0);
  for (const e of graph.edges) {
    inDegree.set(e.to, (inDegree.get(e.to) ?? 0) + 1);
  }

  const churnByFile = new Map<string, number>();
  if (behavioral.available) {
    for (const spot of behavioral.hotspots) {
      churnByFile.set(spot.file, spot.churn);
    }
  }

  const uf = new UnionFind();
  const groupReasons = new Map<string, string[]>();
  const addReason = (file: string, reason: string) => {
    const existing = groupReasons.get(file) ?? [];
    if (!existing.includes(reason)) existing.push(reason);
    groupReasons.set(file, existing);
  };

  for (const f of allFiles) {
    uf.find(f);
  }

  // Pair C source/header units without double-counting edges.
  for (const pair of graph.headerSourcePairs ?? []) {
    uf.union(pair.source, pair.header);
    addReason(pair.source, `Paired source/header (${pair.source} + ${pair.header})`);
    addReason(pair.header, `Paired source/header (${pair.source} + ${pair.header})`);
  }

  // Cycle grouping: unguarded cycles MUST be co-ported; guarded C header cycles MUST NOT force grouping.
  if (graph.cycleDetails && graph.cycleDetails.length === graph.cycles.length) {
    for (const detail of graph.cycleDetails) {
      const nodes = [...new Set(detail.nodes)];
      if (!detail.guarded && nodes.length >= 2) {
        for (let i = 1; i < nodes.length; i += 1) {
          uf.union(nodes[0]!, nodes[i]!);
        }
        for (const node of nodes) {
          addReason(node, "Co-ported: unguarded circular dependency cannot straddle a boundary");
        }
      } else if (detail.guarded) {
        for (const node of nodes) {
          addReason(node, "Guarded header cycle (not forced into one unit)");
        }
      }
    }
  } else {
    for (const cycle of graph.cycles) {
      const nodes = [...new Set(cycle)];
      if (nodes.length >= 2) {
        for (let i = 1; i < nodes.length; i += 1) {
          uf.union(nodes[0]!, nodes[i]!);
        }
        for (const node of nodes) {
          addReason(node, "Co-ported: circular dependency cannot straddle a boundary");
        }
      }
    }
  }

  // Optional coarse granularity groups non-cycle files by parent directory.
  if (unitGranularity === "coarse") {
    const byDir = new Map<string, string[]>();
    for (const f of allFiles) {
      const dir = path.posix.dirname(f);
      const list = byDir.get(dir) ?? [];
      list.push(f);
      byDir.set(dir, list);
    }
    for (const [dir, list] of byDir.entries()) {
      for (let i = 1; i < list.length; i += 1) {
        uf.union(list[0]!, list[i]!);
        addReason(list[i]!, `Coarse directory grouping (${dir})`);
      }
    }
  }

  const groups = new Map<string, string[]>();
  for (const f of allFiles) {
    const root = uf.find(f);
    const list = groups.get(root) ?? [];
    list.push(f);
    groups.set(root, list);
  }

  const boundaryKind = inferBoundaryKind(sourceEcosystem);
  const runnerHintText =
    sourceProfile?.testRunnerHints && sourceProfile.testRunnerHints.length > 0
      ? `SUPPLY: source test command (profile hints: ${sourceProfile.testRunnerHints.join(", ")})`
      : "SUPPLY: source test command";
  const sourceValidationHints = [
    analysis.testing.detected ? runnerHintText : `${runnerHintText} — no test runner detected in repo`,
    `SUPPLY: target ${targetEcosystem} build/test command`
  ];

  const evidenceSourceParts = [
    graph.edgeCount > 0 ? "dependency-graph" : "file-inventory",
    behavioral.available ? "git-churn" : "no-git-churn",
    graph.cBuildInfo ? `build-files(${graph.cBuildInfo.buildFiles.join(",")})` : "generic-scan"
  ];
  const evidenceSource = evidenceSourceParts.join(", ");

  const rawUnits = [...groups.values()].map((rawFiles) => {
    const files = [...rawFiles].sort();
    const id = slugify(files.length === 1 ? files[0]! : `${path.basename(files[0]!, path.extname(files[0]!))}-group`);
    const fileSetInUnit = new Set(files);
    // External fan-in only (exclude internal edges inside the same unit).
    const fanIn = graph.edges.filter((e) => fileSetInUnit.has(e.to) && !fileSetInUnit.has(e.from)).length;
    const churn = files.reduce((sum, f) => sum + (churnByFile.get(f) ?? 0), 0);
    const reasons = [...new Set(files.flatMap((f) => groupReasons.get(f) ?? []))];
    const groupingReason =
      reasons.length > 0
        ? reasons.join("; ")
        : files.length === 1
          ? "Standalone file unit"
          : "Grouped by module boundary";
    const provisional =
      graphIncomplete && files.some((f) => filesWithUnresolved.has(f) || filesWithIncludePath.has(f));
    return { id, files, fanIn, churn, groupingReason, provisional };
  });

  // Deduplicate any slug collision deterministically.
  const usedIds = new Map<string, number>();
  const uniqueUnits = rawUnits.map((u) => {
    const count = usedIds.get(u.id) ?? 0;
    usedIds.set(u.id, count + 1);
    const finalId = count === 0 ? u.id : `${u.id}-${count + 1}`;
    return { ...u, id: finalId };
  });

  // Explicit ordering policy: leaves (fan-in 0) -> lowest churn -> lowest fan-in -> lexical id.
  uniqueUnits.sort((a, b) => {
    const leafA = a.fanIn === 0 ? 0 : 1;
    const leafB = b.fanIn === 0 ? 0 : 1;
    if (leafA !== leafB) return leafA - leafB;
    if (a.churn !== b.churn) return a.churn - b.churn;
    if (a.fanIn !== b.fanIn) return a.fanIn - b.fanIn;
    return a.id.localeCompare(b.id);
  });

  // If repo had zero source files, still produce one process-only baseline unit.
  if (uniqueUnits.length === 0) {
    uniqueUnits.push({
      id: "process-baseline",
      files: [],
      fanIn: 0,
      churn: 0,
      groupingReason: "Process-only fallback unit (no dependency graph nodes discovered)",
      provisional: true
    });
  }

  const units: PortUnit[] = [];
  const contractFiles: Array<{ path: string; content: string }> = [];
  const tickets: PortTicketDraft[] = [];
  let ticketCounter = 1;

  for (let i = 0; i < uniqueUnits.length; i += 1) {
    const u = uniqueUnits[i]!;
    const rank = i + 1;
    const whyThisRank =
      u.fanIn === 0
        ? `Rank ${rank}: leaf unit (fan-in=0, churn=${u.churn}) — establish boundary machinery on a low-risk surface first.`
        : `Rank ${rank}: fan-in=${u.fanIn}, churn=${u.churn} — port after lower fan-in units prove the boundary contract.`;
    const contractPath = `contracts/${u.id}.md`;
    const signatures = sourceEcosystem === "c" ? await extractCHeaderSignatures(analysis.repoPath, u.files) : [];
    const contractDraft = buildContractMarkdown(
      { id: u.id, name: u.id, files: u.files, boundaryKind, provisional: u.provisional },
      signatures,
      sourceEcosystem,
      targetEcosystem
    );
    const phases = buildPhases(u.id, sourceValidationHints, targetEcosystem);

    units.push({
      id: u.id,
      name: u.id,
      rank,
      files: u.files,
      fanIn: u.fanIn,
      churn: u.churn,
      evidenceSource,
      groupingReason: u.groupingReason,
      provisional: u.provisional,
      boundaryKind,
      boundaryContractPath: contractPath,
      contractDraft,
      validationHints: sourceValidationHints,
      whyThisRank,
      phases
    });

    contractFiles.push({ path: contractPath, content: contractDraft });

    for (const p of phases) {
      const ticketId = `P-${String(ticketCounter).padStart(3, "0")}`;
      ticketCounter += 1;
      const ticketPath = `tickets/${ticketId}-${u.id}-${p.phase}.md`;
      const ticketMarkdown = [
        `# ${ticketId}: Port \`${u.id}\` — ${p.phase}`,
        "",
        `- **kind:** \`port\``,
        `- **unit:** \`${u.id}\``,
        `- **boundary:** \`${boundaryKind}\` (\`${contractPath}\`, draft/unverified)`,
        `- **phase:** \`${p.phase}\``,
        `- **oracle:** \`${p.oraclePlaceholder}\``,
        `- **baseline recipes:** ${p.baselineRecipes.map((r) => `\`${r}\``).join(", ")}`,
        "",
        `> **Known limitation:** ${KNOWN_LIMITATION_TEXT}`,
        "",
        "## Actions",
        "",
        ...p.actions.map((a, idx) => `${idx + 1}. ${a}`),
        "",
        "## Exit Criteria (Oracle-Based)",
        "",
        ...p.exitCriteria.map((c) => `- [ ] ${c}`),
        ""
      ].join("\n");
      tickets.push({
        id: ticketId,
        kind: "port",
        unitId: u.id,
        boundaryKind,
        phase: p.phase,
        oracleId: p.oraclePlaceholder,
        title: `Port ${u.id} (${p.phase})`,
        path: ticketPath,
        exitCriteria: p.exitCriteria,
        markdown: ticketMarkdown
      });
    }
  }

  const mdLines: string[] = [
    "# Port Map Plan",
    "",
    `- **Repository:** \`${analysis.repoPath}\``,
    `- **Source ecosystem:** \`${sourceEcosystem}\``,
    `- **Target ecosystem:** \`${targetEcosystem}\``,
    `- **Strategy:** \`${strategy}\` (granularity: \`${unitGranularity}\`)`,
    `- **Support tier:** **${supportTier}**`,
    `  - ${supportTierReason}`,
    `- **Graph completeness:** ${graphIncomplete ? "**incomplete — affected units marked provisional**" : "complete"}`,
    ""
  ];

  if (graphIncomplete) {
    mdLines.push("> **Uncertainty Warning (Provisional Ordering):**");
    for (const reason of incompleteReasons) {
      mdLines.push(`> - ${reason}`);
    }
    mdLines.push("");
  }

  mdLines.push(`> **Known Limitation:** ${KNOWN_LIMITATION_TEXT}`, "");
  mdLines.push(
    "## Baseline Practice Chain",
    "",
    "```text",
    "golden-master-approval-testing -> branch-by-abstraction -> dual-run-verification -> feature-flag-cutover -> strangler-fig-migration",
    "```",
    "",
    "## Recommended Unit Order (Recommendation, Not a Mandate)",
    "",
    "Ordering policy: leaf units (`fan-in = 0`) first, then ascending Git churn, ascending external fan-in, and lexical unit ID for determinism.",
    "",
    "| Rank | Unit | Files | External Fan-In | Churn | Provisional | Grouping Reason | Contract |",
    "| ---: | --- | --- | ---: | ---: | --- | --- | --- |"
  );
  for (const u of units) {
    const filesCell = u.files.length > 0 ? u.files.map((f) => `\`${f}\``).join(", ") : "(process baseline)";
    mdLines.push(
      `| ${u.rank} | \`${u.id}\` | ${filesCell} | ${u.fanIn} | ${u.churn} | ${u.provisional ? "yes" : "no"} | ${u.groupingReason} | \`${u.boundaryContractPath}\` (draft) |`
    );
  }
  mdLines.push("", "## Unit Details & Phases", "");

  for (const u of units) {
    mdLines.push(
      `### ${u.rank}. \`${u.id}\`${u.provisional ? " (provisional)" : ""}`,
      "",
      `- **Why this rank:** ${u.whyThisRank}`,
      `- **Evidence source:** ${u.evidenceSource}`,
      `- **Boundary contract:** \`${u.boundaryContractPath}\` (\`${u.boundaryKind}\`, **draft, unverified**)`,
      `- **Validation hints:**`,
      ...u.validationHints.map((h) => `  - ${h}`),
      ""
    );
    for (const p of u.phases) {
      mdLines.push(
        `#### Phase: \`${p.phase}\``,
        `- **Baselines:** ${p.baselineRecipes.map((r) => `\`${r}\``).join(", ")}`,
        `- **Oracle placeholder:** \`${p.oraclePlaceholder}\``,
        `- **Exit criteria:**`,
        ...p.exitCriteria.map((c) => `  - ${c}`),
        ""
      );
    }
  }

  mdLines.push("## Port Tickets", "");
  for (const t of tickets) {
    mdLines.push(`- \`${t.id}\` (\`kind: port\`, unit: \`${t.unitId}\`, phase: \`${t.phase}\`) — \`${t.path}\``);
  }
  mdLines.push("", "## Known Limitations", "", ...PORT_KNOWN_LIMITATIONS.map((l) => `- ${l}`), "");

  return {
    repoPath: analysis.repoPath,
    sourceEcosystem,
    targetEcosystem,
    strategy,
    unitGranularity,
    supportTier,
    supportTierReason,
    graphIncomplete,
    incompleteReasons,
    units,
    tickets,
    knownLimitations: [...PORT_KNOWN_LIMITATIONS],
    contractFiles,
    markdown: mdLines.join("\n").trimEnd() + "\n"
  };
}
