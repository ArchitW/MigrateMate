import path from "node:path";
import { analyzeBehavioralHistory } from "../analyzers/gitBehavioralAnalyzer.js";
import { analyzeDependencyGraph, generateSystemMapMarkdown } from "../analyzers/dependencyGraphAnalyzer.js";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import { generateMigrationPlan } from "../planning/migrationPlanner.js";
import { generateKnownIssuesMarkdown } from "../reports/knownIssuesMarkdown.js";
import { generateReportMarkdown } from "../reports/markdownReport.js";
import { generateMigrationPlanMarkdown } from "../reports/migrationPlanMarkdown.js";
import { generateRecommendedRecipesMarkdown } from "../reports/recommendedRecipesMarkdown.js";
import {
  assertMigrateMateOutput,
  writeReportFiles,
  type ReportFileInput,
  type WrittenReportFile
} from "../reports/reportWriter.js";
import {
  buildWorkspaceState,
  generateDecisionsMarkdown,
  generateFindingsMarkdown,
  generateTasksMarkdown,
  generateTicketMarkdown,
  type ProjectWorkspaceState
} from "../reports/workspaceDocs.js";
import { RecipeCache } from "../recipes/recipeCache.js";
import type { RecipeSource } from "../recipes/recipeSource.js";
import { exists, readFile } from "../utils/fs.js";
import { handleRecommendRecipes } from "./recommendRecipes.js";
import type { GenerateReportInput } from "./schemas.js";

export interface GenerateReportOutput {
  repoPath: string;
  outputPath: string;
  files: WrittenReportFile[];
}

export interface GenerateReportDeps {
  analyze?: typeof analyzeRepository;
  cache?: RecipeCache;
  source?: RecipeSource;
}

async function readExistingText(filePath: string): Promise<string | null> {
  if (!(await exists(filePath))) {
    return null;
  }
  return readFile(filePath);
}

async function readPreviousState(statePath: string): Promise<ProjectWorkspaceState | null> {
  const raw = await readExistingText(statePath);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as ProjectWorkspaceState;
  } catch {
    return null;
  }
}

/**
 * Orchestrates analysis, recommendations, planning, and Markdown report
 * generation, then writes an incremental project workspace under <repoPath>/.migratemate.
 * On overwrite=true, existing ticket statuses, decisions.md, and known-issues.md
 * are preserved instead of erased.
 */
export async function handleGenerateReport(
  input: GenerateReportInput,
  deps: GenerateReportDeps = {}
): Promise<GenerateReportOutput> {
  const cache = deps.cache ?? new RecipeCache();
  const analyze = deps.analyze ?? analyzeRepository;
  const outputPathInput = input.outputPath ?? ".migratemate";
  const includeRecipes = input.includeRecipes ?? true;
  const overwrite = input.overwrite ?? false;

  const analysis = await analyze(input.repoPath);
  const outputPath = assertMigrateMateOutput(analysis.repoPath, outputPathInput);

  const recommendationResult = await handleRecommendRecipes(
    {
      repoPath: input.repoPath,
      ...(input.ecosystem ? { ecosystem: input.ecosystem } : {}),
      refreshRecipes: false,
      includeDrafts: input.includeDrafts ?? false
    },
    { cache, source: deps.source, analyze: async () => analysis }
  );
  const recommendations = recommendationResult.recommendations;
  const plan = await generateMigrationPlan({ analysis, recommendations });

  const previousState = overwrite ? await readPreviousState(path.join(outputPath, "state.json")) : null;
  const existingKnownIssues = overwrite ? await readExistingText(path.join(outputPath, "known-issues.md")) : null;
  const existingDecisions = overwrite ? await readExistingText(path.join(outputPath, "decisions.md")) : null;

  const state = buildWorkspaceState(analysis, plan, recommendationResult.missingSkills, previousState);
  const dependencyGraph = await analyzeDependencyGraph(analysis.repoPath);
  const behavioral = await analyzeBehavioralHistory(analysis.repoPath);

  let findingsMarkdown = generateFindingsMarkdown(analysis, state.findings, state.metricDeltas);
  if (behavioral.available && behavioral.hotspots.length > 0) {
    const hotspotLines = [
      "",
      "## Behavioral Hotspots (Git History)",
      "",
      "| File | Commits | Churn | Complexity | Hotspot Score |",
      "|---|---|---|---|---|"
    ];
    for (const spot of behavioral.hotspots.slice(0, 10)) {
      hotspotLines.push(
        `| \`${spot.file}\` | ${spot.commits} | ${spot.churn} | ${spot.complexity} | ${spot.hotspotScore} |`
      );
    }
    findingsMarkdown = findingsMarkdown.trimEnd() + "\n" + hotspotLines.join("\n") + "\n";
  }

  const files: ReportFileInput[] = [
    {
      path: "report.md",
      content: generateReportMarkdown(analysis, recommendations, plan, {
        missingSkills: recommendationResult.missingSkills,
        ...(recommendationResult.warnings ? { warnings: recommendationResult.warnings } : {})
      }),
      type: "report"
    },
    { path: "migration-plan.md", content: generateMigrationPlanMarkdown(plan), type: "migration-plan" },
    {
      path: "findings.md",
      content: findingsMarkdown,
      type: "findings"
    },
    {
      path: "known-issues.md",
      content: existingKnownIssues ?? generateKnownIssuesMarkdown(state.findings),
      type: "known-issues"
    },
    { path: "tasks.md", content: generateTasksMarkdown(state), type: "tasks" },
    ...state.tickets
      .filter((ticket) => ticket.kind !== "port")
      .map((ticket) => ({
        path: ticket.path,
        content: generateTicketMarkdown(ticket, state.preconditions),
        type: "tickets" as const
      })),
    { path: "decisions.md", content: existingDecisions ?? generateDecisionsMarkdown(state), type: "decisions" },
    { path: "system-map.md", content: generateSystemMapMarkdown(dependencyGraph), type: "system-map" },
    { path: "state.json", content: JSON.stringify(state, null, 2) + "\n", type: "state" }
  ];
  if (includeRecipes) {
    files.push({
      path: "recommended-recipes.md",
      content: generateRecommendedRecipesMarkdown(recommendations),
      type: "recipes"
    });
  }

  const written = await writeReportFiles(analysis.repoPath, outputPathInput, files, overwrite);
  return { repoPath: analysis.repoPath, outputPath, files: written };
}
