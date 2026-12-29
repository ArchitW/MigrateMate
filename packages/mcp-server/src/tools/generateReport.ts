import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import { generateMigrationPlan } from "../planning/migrationPlanner.js";
import { generateKnownIssuesMarkdown } from "../reports/knownIssuesMarkdown.js";
import { generateReportMarkdown } from "../reports/markdownReport.js";
import { generateMigrationPlanMarkdown } from "../reports/migrationPlanMarkdown.js";
import { generateRecommendedRecipesMarkdown } from "../reports/recommendedRecipesMarkdown.js";
import { writeReportFiles, type ReportFileInput, type WrittenReportFile } from "../reports/reportWriter.js";
import { RecipeCache } from "../recipes/recipeCache.js";
import type { RecipeSource } from "../recipes/recipeSource.js";
import { resolveOutputPath } from "../utils/paths.js";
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

/**
 * Orchesrates analysis, recommendations, planning, and Markdown report
 * generation, then writes the files safely under <repoPath>/.migratemate.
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
  const outputPath = resolveOutputPath(analysis.repoPath, outputPathInput);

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
    { path: "known-issues.md", content: generateKnownIssuesMarkdown(), type: "known-issues" }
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
