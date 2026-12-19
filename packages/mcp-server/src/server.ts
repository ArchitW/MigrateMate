import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { ZodError } from "zod";
import {
  toolInputSchemas,
  type AnalyzeRepositoryInput,
  type GenerateMigrationPlanInput,
  type GenerateReportInput,
  type GetRecipeInput,
  type RecommendRecipesInput,
  type RefreshRecipesInput,
  type SearchRecipesInput,
  type ToolName
} from "./tools/schemas.js";
import { handleAnalyzeRepository } from "./tools/analyzeRepository.js";
import { handleGenerateMigrationPlan } from "./tools/generateMigrationPlan.js";
import { handleGenerateReport } from "./tools/generateReport.js";
import { handleGetRecipe } from "./tools/getRecipe.js";
import { handleRecommendRecipes } from "./tools/recommendRecipes.js";
import { handleRefreshRecipes } from "./tools/refreshRecipes.js";
import { handleSearchRecipes } from "./tools/searchRecipes.js";
import { toToolResult } from "./tools/toolResult.js";
import { ERROR_CODES, MigrateMateError, toToolError } from "./utils/errors.js";

interface ToolDefinition {
  name: ToolName;
  description: string;
  inputSchema: unknown;
}

const TOOLS: ToolDefinition[] = [
  {
    name: "analyze_repository",
    description: "Analyzes a local JavaScript/TypeScript repo.",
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
    description: "Downloads the latest recipe index from GitHub.",
    inputSchema: {
      type: "object",
      required: ["ecosystem"],
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", enum: ["javascript"] },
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
    inputSchema: {
      type: "object",
      required: ["ecosystem"],
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", enum: ["javascript"] },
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
    inputSchema: {
      type: "object",
      required: ["ecosystem", "id"],
      additionalProperties: false,
      properties: {
        ecosystem: { type: "string", enum: ["javascript"] },
        id: { type: "string" },
        refresh: { type: "boolean", default: false }
      }
    }
  },
  {
    name: "recommend_recipes",
    description: "Analyzes a repo and recommends matching recipes.",
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        ecosystem: { type: "string", enum: ["javascript"], default: "javascript" },
        refreshRecipes: { type: "boolean", default: false },
        includeDrafts: { type: "boolean", default: false }
      }
    }
  },
  {
    name: "generate_migration_plan",
    description: "Generates an incremental migration plan using repo analysis and selected or recommended recipes.",
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        ecosystem: { type: "string", enum: ["javascript"], default: "javascript" },
        recipeIds: { type: "array", description: "Optional selected recipe IDs. If omitted, recommended recipes are used.", items: { type: "string" } },
        target: { type: "string", description: "Optional migration target, e.g. node20, react18, next14." },
        outputFormat: { type: "string", enum: ["json", "markdown"], default: "json" }
      }
    }
  },
  {
    name: "generate_report",
    description: "Writes MigrateMate report files into the target repo.",
    inputSchema: {
      type: "object",
      required: ["repoPath"],
      additionalProperties: false,
      properties: {
        repoPath: { type: "string" },
        outputPath: { type: "string", default: ".migratemate" },
        includeRecipes: { type: "boolean", default: true },
        overwrite: { type: "boolean", default: false }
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
  const server = new Server({ name: "migratemate", version: "0.1.0" }, { capabilities: { tools: {} } });

  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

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
