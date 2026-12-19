import { z } from "zod";

const ecosystemSchema = z.enum(["javascript"]);

const sourceOverrideSchema = z
  .strictObject({
    repo: z.string().min(1).optional(),
    branch: z.string().default("main"),
    basePath: z.string().default("recipes")
  });

export const analyzeRepositoryInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  includeFileTree: z.boolean().default(false),
  maxDepth: z.number().default(4)
});

export const refreshRecipesInputSchema = z.strictObject({
  ecosystem: ecosystemSchema,
  force: z.boolean().default(false),
  source: sourceOverrideSchema.optional()
});

export const searchRecipesInputSchema = z.strictObject({
  ecosystem: ecosystemSchema,
  query: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  risk: z.enum(["low", "medium", "high", "critical"]).optional(),
  status: z.enum(["draft", "stable", "deprecated"]).optional()
});

export const getRecipeInputSchema = z.strictObject({
  ecosystem: ecosystemSchema,
  id: z.string().min(1),
  refresh: z.boolean().default(false)
});

export const recommendRecipesInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  ecosystem: ecosystemSchema.default("javascript"),
  refreshRecipes: z.boolean().default(false),
  includeDrafts: z.boolean().default(false)
});

export const generateMigrationPlanInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  ecosystem: ecosystemSchema.default("javascript"),
  recipeIds: z.array(z.string()).optional(),
  target: z.string().optional(),
  outputFormat: z.enum(["json", "markdown"]).default("json")
});

export const generateReportInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  outputPath: z.string().default(".migratemate"),
  includeRecipes: z.boolean().default(true),
  overwrite: z.boolean().default(false)
});

export const toolInputSchemas = {
  analyze_repository: analyzeRepositoryInputSchema,
  refresh_recipes: refreshRecipesInputSchema,
  search_recipes: searchRecipesInputSchema,
  get_recipe: getRecipeInputSchema,
  recommend_recipes: recommendRecipesInputSchema,
  generate_migration_plan: generateMigrationPlanInputSchema,
  generate_report: generateReportInputSchema
} as const;

export type ToolName = keyof typeof toolInputSchemas;

export type AnalyzeRepositoryInput = z.infer<typeof analyzeRepositoryInputSchema>;
export type RefreshRecipesInput = z.infer<typeof refreshRecipesInputSchema>;
export type SearchRecipesInput = z.infer<typeof searchRecipesInputSchema>;
export type GetRecipeInput = z.infer<typeof getRecipeInputSchema>;
export type RecommendRecipesInput = z.infer<typeof recommendRecipesInputSchema>;
export type GenerateMigrationPlanInput = z.infer<typeof generateMigrationPlanInputSchema>;
export type GenerateReportInput = z.infer<typeof generateReportInputSchema>;
