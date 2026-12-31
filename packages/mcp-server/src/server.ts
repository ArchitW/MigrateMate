import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
  type ToolAnnotations
} from "@modelcontextprotocol/sdk/types.js";
import type { ZodError } from "zod";
import {
  toolInputSchemas,
  type AnalyzeHotspotsInput,
  type AnalyzeRepositoryInput,
  type CaptureGoldenMasterInput,
  type DoctorInput,
  type GenerateMigrationPlanInput,
  type GeneratePortPlanInput,
  type GenerateReportInput,
  type GetRecipeInput,
  type MapDependenciesInput,
  type RecommendRecipesInput,
  type RefreshRecipesInput,
  type ScaffoldSkillInput,
  type SearchRecipesInput,
  type SubmitSkillPrInput,
  type SuggestSeamsInput,
  type ToolName,
  type UpdateTicketInput,
  type VerifyCheckpointInput,
  type VerifyEquivalenceInput
} from "./tools/schemas.js";
import { handleAnalyzeHotspots } from "./tools/analyzeHotspots.js";
import { handleAnalyzeRepository } from "./tools/analyzeRepository.js";
import { handleCaptureGoldenMaster } from "./tools/captureGoldenMaster.js";
import { handleDoctor } from "./tools/doctor.js";
import { handleGeneratePortPlan } from "./tools/generatePortPlan.js";
import { handleVerifyEquivalence } from "./tools/verifyEquivalence.js";
import { handleGenerateMigrationPlan } from "./tools/generateMigrationPlan.js";
import { handleGenerateReport } from "./tools/generateReport.js";
import { handleGetRecipe } from "./tools/getRecipe.js";
import { handleMapDependencies } from "./tools/mapDependencies.js";
import { handleRecommendRecipes } from "./tools/recommendRecipes.js";
import { handleRefreshRecipes } from "./tools/refreshRecipes.js";
import { handleScaffoldSkill } from "./tools/scaffoldSkill.js";
import { handleSearchRecipes } from "./tools/searchRecipes.js";
import { handleSubmitSkillPr } from "./tools/submitSkillPr.js";
import { handleSuggestSeams } from "./tools/suggestSeams.js";
import { handleUpdateTicket } from "./tools/updateTicket.js";
import { handleVerifyCheckpoint } from "./tools/verifyCheckpoint.js";
import { ECOSYSTEMS } from "./ecosystems.js";
import { buildSupportMatrix, SUPPORT_MATRIX_URI } from "./resources/supportMatrix.js";
import { toToolResult } from "./tools/toolResult.js";
import { ERROR_CODES, MigrateMateError, toToolError } from "./utils/errors.js";
import { getServerVersion } from "./utils/serverVersion.js";

const ECOSYSTEM_ENUM = [...ECOSYSTEMS];

interface ToolDefinition {
  name: ToolName;
  description: string;
  inputSchema: unknown;
  annotations: Required<ToolAnnotations>;
}

const TOOLS: ToolDefinition[] = [
  {
    name: "analyze_repository",
    description: "Analyzes a local repository of any language. Detects ecosystems, manifests, dependencies, runtime, tests, CI, and Docker.",
    annotations: {
      title: "Analyze Repository",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string", description: "Absolute or relative path to the repository." },
        includeFileTree: { type: "boolean", default: false },
        maxDepth: { type: "number", default: 4 }
      }
    }
  },
  {
    name: "refresh_recipes",
    description: "Downloads the latest recipe index for an ecosystem from GitHub.",
    annotations: {
      title: "Refresh Recipes",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      required: ["ecosystem"],
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM },
        force: { type: "boolean", default: false },
        source: {
          type: "object",
          description: "Optional override for recipe source.",
          additionalProperties: false,
          properties: {
            repo: { type: "string", description: "GitHub repo in owner/name format." },
            branch: { type: "string", default: "main" },
            basePath: { type: "string", default: "recipes" }
          }
        }
      }
    }
  },
  {
    name: "search_recipes",
    description: "Searches the cached recipe index.",
    annotations: {
      title: "Search Recipes",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      required: ["ecosystem"],
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM },
        query: { type: "string" },
        category: { type: "string" },
        tags: { type: "array", items: { type: "string" } },
        risk: { type: "string", enum: ["low", "medium", "high", "critical"] },
        status: { type: "string", enum: ["draft", "stable", "deprecated"] }
      }
    }
  },
  {
    name: "get_recipe",
    description: "Downloads or reads a full Markdown recipe.",
    annotations: {
      title: "Get Recipe",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      required: ["ecosystem", "id"],
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM },
        id: { type: "string" },
        refresh: { type: "boolean", default: false }
      }
    }
  },
  {
    name: "recommend_recipes",
    description: "Analyzes a repo and recommends matching recipes.",
    annotations: {
      title: "Recommend Recipes",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM, description: "Optional override. Defaults to detected ecosystems." },
        refreshRecipes: { type: "boolean", default: false },
        includeDrafts: { type: "boolean", default: false }
      }
    }
  },
  {
    name: "generate_migration_plan",
    description: "Generates an incremental migration plan using repo analysis and selected or recommended recipes.",
    annotations: {
      title: "Generate Migration Plan",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM, description: "Optional override. Defaults to detected ecosystems." },
        recipeIds: { type: "array", description: "Optional selected recipe IDs. If omitted, recommended recipes are used.", items: { type: "string" } },
        target: { type: "string", description: "Optional migration target, e.g. node20, react18, next14." },
        outputFormat: { type: "string", enum: ["json", "markdown"], default: "json" }
      }
    }
  },
  {
    name: "generate_report",
    description: "Writes MigrateMate incremental project workspace documents (report, migration plan, findings, known issues, tasks, tickets, decisions, state, and recipes) into <repoPath>/.migratemate.",
    annotations: {
      title: "Generate Report",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM, description: "Optional override. Defaults to detected ecosystems." },
        outputPath: { type: "string", default: ".migratemate" },
        includeRecipes: { type: "boolean", default: true },
        includeDrafts: { type: "boolean", default: false },
        overwrite: { type: "boolean", default: false }
      }
    }
  },
  {
    name: "update_ticket",
    description:
      "Updates an incremental migration ticket's status and session notes in <repoPath>/.migratemate (state.json, tasks.md, findings.md, and the ticket Markdown file). Enforces test-first baseline gates unless force=true with a written note.",
    annotations: {
      title: "Update Ticket",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      required: ["repoPath", "ticketId", "status"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        ticketId: { type: "string", description: "Ticket ID such as T-001." },
        status: { type: "string", enum: ["todo", "in_progress", "done", "blocked"] },
        note: { type: "string", description: "Optional progress note, verification result, or gate override justification." },
        outputPath: { type: "string", default: ".migratemate" },
        force: { type: "boolean", default: false, description: "Override test-first gate; requires a detailed note." }
      }
    }
  },
  {
    name: "analyze_hotspots",
    description:
      "Analyzes Git history for churn-by-complexity hotspots, temporal change coupling across commits, and ownership risks.",
    annotations: {
      title: "Analyze Hotspots",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        maxCommits: { type: "number", default: 200 },
        maxResults: { type: "number", default: 15 }
      }
    }
  },
  {
    name: "map_dependencies",
    description:
      "Builds an internal static file dependency graph showing entrypoints, high fan-in shared hubs, orphan candidates, and cycles.",
    annotations: {
      title: "Map Dependencies",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        maxEdges: { type: "number", default: 200 }
      }
    }
  },
  {
    name: "suggest_seams",
    description:
      "Detects testability blockers (DB coupling, superglobals, I/O side effects, concrete instantiations) and recommends dependency-breaking seams and characterization test stubs.",
    annotations: {
      title: "Suggest Seams",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        targetFiles: { type: "array", items: { type: "string" } },
        maxFiles: { type: "number", default: 10 }
      }
    }
  },
  {
    name: "verify_checkpoint",
    description:
      "Verifies ticket exit criteria, checks code-metric regressions against baseline, and inspects Two-Hats git diff scope before marking a ticket done.",
    annotations: {
      title: "Verify Checkpoint",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        ticketId: { type: "string" },
        outputPath: { type: "string", default: ".migratemate" },
        checkGitScope: { type: "boolean", default: true }
      }
    }
  },
  {
    name: "scaffold_skill",
    description:
      "Creates a draft skill from the universal template for a repository dependency that has no skill yet. Returns the template, folder path, index entry, and mandatory live-research instructions for the agent. Writes no project files (may refresh recipe cache index on cache miss).",
    annotations: {
      title: "Scaffold Skill",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      required: ["repoPath", "dependency"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string", description: "Path to the target repository." },
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM, description: "Optional override. Defaults to the detected ecosystem." },
        dependency: { type: "string", description: "Package name that has no skill yet, for example jquery." },
        targetVersion: { type: "string", description: "Optional target version or range, for example 3.x." },
        category: {
          type: "string",
          enum: [
            "runtime",
            "language",
            "framework",
            "library",
            "database",
            "testing",
            "build-tool",
            "module-system",
            "security",
            "ci-cd",
            "docker",
            "architecture",
            "practice",
            "general"
          ],
          default: "library"
        },
        risk: { type: "string", enum: ["low", "medium", "high", "critical"], default: "medium" },
        skillId: { type: "string", description: "Optional lowercase-hyphen skill id override." }
      }
    }
  },
  {
    name: "submit_skill_pr",
    description:
      "Validates a completed skill and creates a pull request for it. Before any push or PR, it returns a summary with status 'consent_required'. The agent must show the summary to the user and call again with confirmed: true only after the user agrees. Uses git over SSH and GITHUB_TOKEN for the pull request.",
    annotations: {
      title: "Submit Skill PR",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      required: ["skillMarkdown"],
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", enum: ECOSYSTEM_ENUM, description: "Optional check. Defaults to the ecosystem in the skill frontmatter." },
        skillMarkdown: { type: "string", description: "Full skill Markdown with frontmatter and a Research section that lists real source URLs and check dates." },
        title: { type: "string", description: "Optional pull request title." },
        body: { type: "string", description: "Optional pull request body." },
        repo: { type: "string", default: "ArchitW/MigrateMate", description: "Target GitHub repo in owner/name format." },
        headRepo: { type: "string", description: "Optional fork repo in owner/name format to push the branch to." },
        baseBranch: { type: "string", default: "main" },
        branchName: { type: "string", description: "Optional branch name override." },
        confirmed: { type: "boolean", default: false, description: "Set true only after the user gives consent." }
      }
    }
  },
  {
    name: "doctor",
    description:
      "Runs read-only setup, bundled asset, recipe index, recipe cache, and optional workspace/network diagnostics. Writes no files and skips network checks unless includeNetwork is true.",
    annotations: {
      title: "Doctor",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        repoPath: { type: "string", description: "Optional repository path to enable .migratemate workspace checks." },
        includeNetwork: { type: "boolean", default: false, description: "When true, checks reachability of the default GitHub raw recipe index." }
      }
    }
  },
  {
    name: "capture_golden_master",
    description:
      "Consent-gated capture of stdout, stderr, and exit code from the current implementation into <repoPath>/.migratemate/oracles/<id>/ (no shell; requires confirmed:true). Encodes current behavior including defects and does not satisfy T-001.",
    annotations: {
      title: "Capture Golden Master",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoPath", "id", "command"],
      properties: {
        repoPath: { type: "string" },
        id: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
        command: { type: "array", minItems: 1, items: { type: "string" }, description: "Argv array executed without a shell." },
        cwd: { type: "string", description: "Optional working directory constrained inside repoPath." },
        normalizers: {
          type: "array",
          description: "Explicit normalization rules frozen into the oracle manifest.",
          items: {
            type: "object",
            required: ["kind"],
            properties: {
              kind: { type: "string", enum: ["iso-timestamp", "uuid", "repo-path", "sort-lines", "regex"] },
              pattern: { type: "string" },
              replacement: { type: "string" },
              flags: { type: "string" }
            }
          }
        },
        timeoutMs: { type: "integer", minimum: 100, maximum: 300000, default: 30000 },
        maxOutputBytes: { type: "integer", minimum: 64, maximum: 10485760, default: 1048576 },
        stabilityRuns: { type: "integer", minimum: 1, maximum: 3, default: 1 },
        overwrite: { type: "boolean", default: false },
        confirmed: { type: "boolean", default: false, description: "Set true only after the user consents to command execution." }
      }
    }
  },
  {
    name: "verify_equivalence",
    description:
      "Consent-gated comparison of a candidate command against a frozen golden-master oracle (no shell; requires confirmed:true). Normalizers come strictly from the manifest. Returns equivalent, divergent, or inconclusive.",
    annotations: {
      title: "Verify Equivalence",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: true
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoPath", "oracleId", "command"],
      properties: {
        repoPath: { type: "string" },
        oracleId: { type: "string", pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" },
        command: { type: "array", minItems: 1, items: { type: "string" }, description: "Argv array executed without a shell." },
        cwd: { type: "string", description: "Optional working directory constrained inside repoPath." },
        confirmed: { type: "boolean", default: false, description: "Set true only after the user consents to command execution." }
      }
    }
  },
  {
    name: "generate_port_plan",
    description:
      "Generates a deterministic port-map plan (port-map.md, draft boundary contracts, and oracle-based P-XXX port tickets) under <repoPath>/.migratemate/. Executes no commands and never fabricates target build/test invocations.",
    annotations: {
      title: "Generate Port Plan",
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["repoPath", "targetEcosystem"],
      properties: {
        repoPath: { type: "string" },
        targetEcosystem: { type: "string", description: "Target ecosystem identifier (unsupported targets still yield a process-only plan)." },
        sourceEcosystem: { type: "string", description: "Optional source ecosystem override." },
        strategy: { type: "string", enum: ["strangler-fig", "branch-by-abstraction"], default: "strangler-fig" },
        unitGranularity: { type: "string", enum: ["module", "coarse"], default: "module" }
      }
    }
  }
];

function validationError(toolName: ToolName, error: ZodError) {
  return toToolError(
    new MigrateMateError(ERROR_CODES.INVALID_INPUT, `Invalid input for tool "${toolName}"`, {
      tool: toolName,
      issues: error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message
      }))
    })
  );
}

function toolNotImplemented(toolName: string) {
  return toToolError(
    new MigrateMateError(ERROR_CODES.NOT_IMPLEMENTED, `Tool "${toolName}" is not implemented in this ticket`)
  );
}

export function createServer(): Server {
  const server = new Server(
    { name: "migratemate", version: getServerVersion() },
    { capabilities: { tools: {}, resources: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      {
        uri: SUPPORT_MATRIX_URI,
        name: "support-matrix",
        title: "MigrateMate Support Matrix",
        description:
          "Live support matrix derived from the ecosystem profile registry and bundled recipe indexes (including port recipe status).",
        mimeType: "application/json"
      }
    ]
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const uri = request.params.uri;
    if (uri !== SUPPORT_MATRIX_URI) {
      throw new MigrateMateError(ERROR_CODES.INVALID_INPUT, `Unknown resource URI: ${uri}`, { uri });
    }
    return {
      contents: [
        {
          uri: SUPPORT_MATRIX_URI,
          mimeType: "application/json",
          text: JSON.stringify(buildSupportMatrix(), null, 2) + "\n"
        }
      ]
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
      const name = request.params.name;
      if (!TOOLS.some((tool) => tool.name === name)) {
        return toToolError(new MigrateMateError(ERROR_CODES.UNKNOWN_TOOL, `Unknown tool: ${name}`));
      }
      const toolName = name as ToolName;
      const parsed = toolInputSchemas[toolName].safeParse(request.params.arguments ?? {});
      if (!parsed.success) {
        return validationError(toolName, parsed.error);
      }
      switch (toolName) {
        case "analyze_repository":
          return toToolResult(await handleAnalyzeRepository(parsed.data as AnalyzeRepositoryInput));
        case "refresh_recipes":
          return toToolResult(await handleRefreshRecipes(parsed.data as RefreshRecipesInput));
        case "search_recipes":
          return toToolResult(await handleSearchRecipes(parsed.data as SearchRecipesInput));
        case "get_recipe":
          return toToolResult(await handleGetRecipe(parsed.data as GetRecipeInput));
        case "recommend_recipes":
          return toToolResult(await handleRecommendRecipes(parsed.data as RecommendRecipesInput));
        case "generate_migration_plan":
          return toToolResult(await handleGenerateMigrationPlan(parsed.data as GenerateMigrationPlanInput));
        case "generate_report":
          return toToolResult(await handleGenerateReport(parsed.data as GenerateReportInput));
        case "update_ticket":
          return toToolResult(await handleUpdateTicket(parsed.data as UpdateTicketInput));
        case "analyze_hotspots":
          return toToolResult(await handleAnalyzeHotspots(parsed.data as AnalyzeHotspotsInput));
        case "map_dependencies":
          return toToolResult(await handleMapDependencies(parsed.data as MapDependenciesInput));
        case "suggest_seams":
          return toToolResult(await handleSuggestSeams(parsed.data as SuggestSeamsInput));
        case "verify_checkpoint":
          return toToolResult(await handleVerifyCheckpoint(parsed.data as VerifyCheckpointInput));
        case "scaffold_skill":
          return toToolResult(await handleScaffoldSkill(parsed.data as ScaffoldSkillInput));
        case "submit_skill_pr":
          return toToolResult(await handleSubmitSkillPr(parsed.data as SubmitSkillPrInput));
        case "doctor":
          return toToolResult(await handleDoctor(parsed.data as DoctorInput));
        case "capture_golden_master":
          return toToolResult(await handleCaptureGoldenMaster(parsed.data as CaptureGoldenMasterInput));
        case "verify_equivalence":
          return toToolResult(await handleVerifyEquivalence(parsed.data as VerifyEquivalenceInput));
        case "generate_port_plan":
          return toToolResult(await handleGeneratePortPlan(parsed.data as GeneratePortPlanInput));
        default:
          return toolNotImplemented(name);
      }
    } catch (error) {
      return toToolError(error);
    }
  });

  return server;
}

export async function startServer(): Promise<void> {
  console.error("MigrateMate MCP server starting");
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
