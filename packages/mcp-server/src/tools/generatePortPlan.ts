import { analyzeBehavioralHistory } from "../analyzers/gitBehavioralAnalyzer.js";
import { analyzeDependencyGraph } from "../analyzers/dependencyGraphAnalyzer.js";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import { generatePortPlan, type PortPlanOutput } from "../planning/portPlanner.js";
import { assertMigrateMateOutput, writeReportFiles, type ReportFileInput } from "../reports/reportWriter.js";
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

/**
 * Generates a deterministic port-map plan (port-map.md, draft boundary
 * contracts, and oracle-based P-XXX port tickets) under <repoPath>/.migratemate/.
 * Executes NO commands and never modifies repo files outside .migratemate/.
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

  const files: ReportFileInput[] = [
    { path: "port-map.md", content: plan.markdown, type: "port-map" },
    ...plan.contractFiles.map((c) => ({ path: c.path, content: c.content, type: "contracts" as const })),
    ...plan.tickets.map((t) => ({ path: t.path, content: t.markdown, type: "tickets" as const }))
  ];

  const written = await writeReportFiles(analysis.repoPath, ".migratemate", files, true);
  return {
    ...plan,
    outputPath,
    writtenFiles: written.map((w) => w.path)
  };
}
