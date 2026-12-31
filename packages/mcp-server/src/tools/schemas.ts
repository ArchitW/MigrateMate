import { z } from "zod";
import { ECOSYSTEMS } from "../ecosystems.js";
import { SKILL_CATEGORIES } from "../skills/skillTemplate.js";

const GITHUB_REPO_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const GIT_REF_REGEX = /^(?!-)(?!.*\.\.)[A-Za-z0-9._/-]+$/;
const SAFE_RELATIVE_PATH_REGEX = /^(?!-)(?!.*\.\.)(?!.*\/\/)[A-Za-z0-9._/-]+$/;

const ecosystemSchema = z.enum(ECOSYSTEMS);

const sourceOverrideSchema = z
  .strictObject({
    repo: z.string().regex(GITHUB_REPO_REGEX, "Use owner/name format.").optional(),
    branch: z.string().regex(GIT_REF_REGEX, "Use a valid git branch name without leading '-' or '..'.").default("main"),
    basePath: z
      .string()
      .regex(SAFE_RELATIVE_PATH_REGEX, "Use a relative path without leading '-' or '..'.")
      .default("recipes")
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
  ecosystem: ecosystemSchema.optional(),
  refreshRecipes: z.boolean().default(false),
  includeDrafts: z.boolean().default(false)
});

export const generateMigrationPlanInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  ecosystem: ecosystemSchema.optional(),
  recipeIds: z.array(z.string()).optional(),
  target: z.string().optional(),
  outputFormat: z.enum(["json", "markdown"]).default("json")
});

export const generateReportInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  ecosystem: ecosystemSchema.optional(),
  outputPath: z.string().default(".migratemate"),
  includeRecipes: z.boolean().default(true),
  includeDrafts: z.boolean().default(false),
  overwrite: z.boolean().default(false)
});

export const updateTicketInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  ticketId: z.string().min(1),
  status: z.enum(["todo", "in_progress", "done", "blocked"]),
  note: z.string().optional(),
  outputPath: z.string().default(".migratemate"),
  force: z.boolean().default(false),
  oracleId: z.string().min(1).optional()
});

export const analyzeHotspotsInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  maxCommits: z.number().int().min(1).max(2000).default(200),
  maxResults: z.number().int().min(1).max(100).default(15)
});

export const mapDependenciesInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  maxEdges: z.number().int().min(1).max(2000).default(200)
});

export const suggestSeamsInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  targetFiles: z.array(z.string()).optional(),
  maxFiles: z.number().int().min(1).max(50).default(10)
});

export const verifyCheckpointInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  ticketId: z.string().optional(),
  outputPath: z.string().default(".migratemate"),
  checkGitScope: z.boolean().default(true)
});

export const scaffoldSkillInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  ecosystem: ecosystemSchema.optional(),
  dependency: z.string().min(1),
  targetVersion: z.string().min(1).optional(),
  category: z.enum(SKILL_CATEGORIES).default("library"),
  risk: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  skillId: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, digits, and hyphens.")
    .optional()
});

export const submitSkillPrInputSchema = z.strictObject({
  ecosystem: ecosystemSchema.optional(),
  skillMarkdown: z.string().min(1),
  title: z.string().min(5).optional(),
  body: z.string().optional(),
  repo: z
    .string()
    .regex(GITHUB_REPO_REGEX, "Use owner/name format.")
    .default("ArchitW/MigrateMate"),
  headRepo: z.string().regex(GITHUB_REPO_REGEX, "Use owner/name format.").optional(),
  baseBranch: z
    .string()
    .regex(GIT_REF_REGEX, "Use a valid git branch name without leading '-' or '..'.")
    .default("main"),
  branchName: z
    .string()
    .regex(GIT_REF_REGEX, "Use letters, digits, dots, underscores, hyphens, or slashes without leading '-' or '..'.")
    .optional(),
  confirmed: z.boolean().default(false)
});

const ORACLE_ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const normalizerRuleSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("iso-timestamp") }),
  z.strictObject({ kind: z.literal("uuid") }),
  z.strictObject({ kind: z.literal("repo-path") }),
  z.strictObject({ kind: z.literal("sort-lines") }),
  z.strictObject({
    kind: z.literal("regex"),
    pattern: z.string().min(1),
    replacement: z.string(),
    flags: z.string().optional()
  })
]);

export const captureGoldenMasterInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  id: z.string().regex(ORACLE_ID_REGEX, "Use lowercase letters, digits, and hyphens."),
  command: z.array(z.string().min(1)).min(1),
  cwd: z.string().min(1).optional(),
  normalizers: z.array(normalizerRuleSchema).default([]),
  timeoutMs: z.number().int().min(100).max(300_000).default(30_000),
  maxOutputBytes: z.number().int().min(64).max(10_485_760).default(1_048_576),
  stabilityRuns: z.number().int().min(1).max(3).default(1),
  overwrite: z.boolean().default(false),
  confirmed: z.boolean().default(false)
});

// Normalizers are intentionally NOT accepted here: they are frozen in the capture manifest.
export const verifyEquivalenceInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  oracleId: z.string().regex(ORACLE_ID_REGEX, "Use lowercase letters, digits, and hyphens."),
  command: z.array(z.string().min(1)).min(1),
  cwd: z.string().min(1).optional(),
  confirmed: z.boolean().default(false)
});

export const generatePortPlanInputSchema = z.strictObject({
  repoPath: z.string().min(1),
  targetEcosystem: z.string().min(1),
  sourceEcosystem: z.string().min(1).optional(),
  strategy: z.enum(["strangler-fig", "branch-by-abstraction"]).default("strangler-fig"),
  unitGranularity: z.enum(["module", "coarse"]).default("module")
});

export const doctorInputSchema = z.strictObject({
  repoPath: z.string().min(1).optional(),
  includeNetwork: z.boolean().default(false)
});

export const toolInputSchemas = {
  analyze_repository: analyzeRepositoryInputSchema,
  refresh_recipes: refreshRecipesInputSchema,
  search_recipes: searchRecipesInputSchema,
  get_recipe: getRecipeInputSchema,
  recommend_recipes: recommendRecipesInputSchema,
  generate_migration_plan: generateMigrationPlanInputSchema,
  generate_report: generateReportInputSchema,
  update_ticket: updateTicketInputSchema,
  analyze_hotspots: analyzeHotspotsInputSchema,
  map_dependencies: mapDependenciesInputSchema,
  suggest_seams: suggestSeamsInputSchema,
  verify_checkpoint: verifyCheckpointInputSchema,
  scaffold_skill: scaffoldSkillInputSchema,
  submit_skill_pr: submitSkillPrInputSchema,
  doctor: doctorInputSchema,
  capture_golden_master: captureGoldenMasterInputSchema,
  verify_equivalence: verifyEquivalenceInputSchema,
  generate_port_plan: generatePortPlanInputSchema
} as const;

export type ToolName = keyof typeof toolInputSchemas;

export type AnalyzeRepositoryInput = z.infer<typeof analyzeRepositoryInputSchema>;
export type RefreshRecipesInput = z.infer<typeof refreshRecipesInputSchema>;
export type SearchRecipesInput = z.infer<typeof searchRecipesInputSchema>;
export type GetRecipeInput = z.infer<typeof getRecipeInputSchema>;
export type RecommendRecipesInput = z.infer<typeof recommendRecipesInputSchema>;
export type GenerateMigrationPlanInput = z.infer<typeof generateMigrationPlanInputSchema>;
export type GenerateReportInput = z.infer<typeof generateReportInputSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketInputSchema>;
export type AnalyzeHotspotsInput = z.infer<typeof analyzeHotspotsInputSchema>;
export type MapDependenciesInput = z.infer<typeof mapDependenciesInputSchema>;
export type SuggestSeamsInput = z.infer<typeof suggestSeamsInputSchema>;
export type VerifyCheckpointInput = z.infer<typeof verifyCheckpointInputSchema>;
export type ScaffoldSkillInput = z.infer<typeof scaffoldSkillInputSchema>;
export type SubmitSkillPrInput = z.infer<typeof submitSkillPrInputSchema>;
export type DoctorInput = z.infer<typeof doctorInputSchema>;
export type CaptureGoldenMasterInput = z.infer<typeof captureGoldenMasterInputSchema>;
export type VerifyEquivalenceInput = z.infer<typeof verifyEquivalenceInputSchema>;
export type GeneratePortPlanInput = z.infer<typeof generatePortPlanInputSchema>;
