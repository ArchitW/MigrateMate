import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { copyFile, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer } from "../../src/server.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleAnalyzeRepository } from "../../src/tools/analyzeRepository.js";
import { handleGenerateMigrationPlan } from "../../src/tools/generateMigrationPlan.js";
import { handleGenerateReport } from "../../src/tools/generateReport.js";
import { handleGetRecipe } from "../../src/tools/getRecipe.js";
import { handleRecommendRecipes } from "../../src/tools/recommendRecipes.js";
import { handleRefreshRecipes } from "../../src/tools/refreshRecipes.js";
import { handleSearchRecipes } from "../../src/tools/searchRecipes.js";
import {
  analyzeRepositoryInputSchema,
  generateMigrationPlanInputSchema,
  generateReportInputSchema,
  getRecipeInputSchema,
  recommendRecipesInputSchema,
  refreshRecipesInputSchema,
  searchRecipesInputSchema
} from "../../src/tools/schemas.js";
import { ERROR_CODES } from "../../src/utils/errors.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const repoRoot = fileURLToPath(new URL("../../../..", import.meta.url));
let tempRoot: string;
let exampleIndex: RecipeIndex;
let indexJson: string;
let recipeIndexMarkdown: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

function fixturePath(name: string): string {
  return path.join(fixturesDir, name);
}

function readRepoFile(relativePath: string): Promise<string> {
  return readFile(path.join(repoRoot, relativePath), "utf8");
}

function mockFetch(handler: (url: string) => { status?: number; body?: string } | Error) {
  const fn = vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const result = handler(url);
    if (result instanceof Error) {
      throw result;
    }
    const status = result.status ?? 200;
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => result.body ?? ""
    } as Response;
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

async function seedCache(index: RecipeIndex = exampleIndex): Promise<RecipeCache> {
  const cache = new RecipeCache();
  await cache.writeIndex("javascript", index);
  return cache;
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-integration-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
  indexJson = await readRepoFile("recipes/javascript/index.json");
  exampleIndex = JSON.parse(indexJson) as RecipeIndex;
  recipeIndexMarkdown = await readRepoFile("recipes/javascript/runtime/node-12-to-18.md");
});

beforeEach(async () => {
  await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("analyze_repository integration", () => {
  it("detects expected stack signals for all 5 fixtures", async () => {
    const node12 = await handleAnalyzeRepository(analyzeRepositoryInputSchema.parse({ repoPath: fixturePath("node12-express-no-tests") }));
    expect(node12.runtime.node).toBe("12.x");
    expect(node12.frameworks).toContain("express");
    expect(node12.testing.confidence).toBe("none");
    expect(node12.docker.detected).toBe(true);
    expect(node12.summary.overallRisk).toBe("high");

    const node14 = await handleAnalyzeRepository(analyzeRepositoryInputSchema.parse({ repoPath: fixturePath("node14-react-jest") }));
    expect(node14.runtime.node).toBe("14.x");
    expect(node14.frameworks).toContain("react");
    expect(node14.testing.detected).toBe(true);
    expect(node14.testing.frameworks).toContain("jest");
    expect(node14.packageJson?.scripts.test).toBe("jest");

    const next = await handleAnalyzeRepository(analyzeRepositoryInputSchema.parse({ repoPath: fixturePath("typescript-nextjs") }));
    expect(next.languages).toContain("typescript");
    expect(next.frameworks).toContain("nextjs");
    expect(next.dependencies.next).toBe("13.5.0");
    expect(next.devDependencies.typescript).toBe("5.2.2");

    const request = await handleAnalyzeRepository(analyzeRepositoryInputSchema.parse({ repoPath: fixturePath("deprecated-request-package") }));
    expect(request.dependencies.request).toBe("2.88.2");
    expect(request.devDependencies.jest).toBe("29.7.0");
    expect(request.testing.detected).toBe(true);

    const lockfiles = await handleAnalyzeRepository(analyzeRepositoryInputSchema.parse({ repoPath: fixturePath("multiple-lockfiles") }));
    expect(lockfiles.risks.map((risk) => risk.id)).toContain("multiple-lockfiles-detected");
  });
});

describe("refresh_recipes integration", () => {
  it("downloads the index, writes cache, forces refresh, and falls back on network error", async () => {
    const fetchMock = mockFetch((url) => (url.endsWith("/javascript/index.json") ? { body: indexJson } : { status: 404 }));
    const first = await handleRefreshRecipes(refreshRecipesInputSchema.parse({ ecosystem: "javascript" }));
    expect(first.updated).toBe(true);
    expect(first.recipeCount).toBe(29);
    expect(JSON.parse(await readFile(first.cachePath, "utf8"))).toEqual(exampleIndex);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const cached = await handleRefreshRecipes(refreshRecipesInputSchema.parse({ ecosystem: "javascript" }));
    expect(cached.updated).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await handleRefreshRecipes(refreshRecipesInputSchema.parse({ ecosystem: "javascript", force: true }));
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.unstubAllGlobals();
    mockFetch(() => new Error("offline"));
    const fallback = await handleRefreshRecipes(refreshRecipesInputSchema.parse({ ecosystem: "javascript", force: true }));
    expect(fallback.updated).toBe(false);
    expect(fallback.recipeCount).toBe(29);
    expect(fallback.warning).toBeTruthy();
  });
});

describe("search_recipes integration", () => {
  it("filters by query, category, tags, risk, and status", async () => {
    const cache = await seedCache();
    const query = await handleSearchRecipes(searchRecipesInputSchema.parse({ ecosystem: "javascript", query: "request" }), { cache });
    expect(query.matches.map((entry) => entry.id)).toContain("replace-request-with-fetch");

    const category = await handleSearchRecipes(searchRecipesInputSchema.parse({ ecosystem: "javascript", category: "runtime" }), { cache });
    expect(category.matches.map((entry) => entry.id).sort()).toEqual(["node-12-to-18", "node-14-to-20", "node-20-to-24"]);

    const tags = await handleSearchRecipes(searchRecipesInputSchema.parse({ ecosystem: "javascript", tags: ["jest"] }), { cache });
    expect(tags.matches.map((entry) => entry.id)).toContain("jest-26-to-29");

    const risk = await handleSearchRecipes(searchRecipesInputSchema.parse({ ecosystem: "javascript", risk: "high" }), { cache });
    expect(risk.matches.every((entry) => entry.risk === "high")).toBe(true);
    expect(risk.matches.length).toBeGreaterThan(0);

    const status = await handleSearchRecipes(searchRecipesInputSchema.parse({ ecosystem: "javascript", status: "stable" }), { cache });
    expect(status.matches.length).toBe(29);
  });
});

describe("get_recipe integration", () => {
  it("handles cache hit, cache miss download, refresh, and not found", async () => {
    const cache = await seedCache();
    await cache.writeRecipe("javascript", "recipes/javascript/runtime/node-12-to-18.md", recipeIndexMarkdown);
    const fetchMock = mockFetch((url) => ({
      body: url.endsWith(".md") ? recipeIndexMarkdown.replace("id: node-12-to-18", "id: node-14-to-20") : indexJson
    }));

    const hit = await handleGetRecipe(getRecipeInputSchema.parse({ ecosystem: "javascript", id: "node-12-to-18" }), { cache });
    expect(hit.cached).toBe(true);
    expect(hit.content).toContain("## Migration Steps");
    expect(fetchMock).not.toHaveBeenCalled();

    const miss = await handleGetRecipe(getRecipeInputSchema.parse({ ecosystem: "javascript", id: "node-14-to-20" }), { cache });
    expect(miss.cached).toBe(false);
    expect(miss.frontmatter.id).toBe("node-14-to-20");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const refresh = await handleGetRecipe(
      getRecipeInputSchema.parse({ ecosystem: "javascript", id: "node-14-to-20", refresh: true }),
      { cache }
    );
    expect(refresh.cached).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await expect(
      handleGetRecipe(getRecipeInputSchema.parse({ ecosystem: "javascript", id: "missing-recipe" }), { cache })
    ).rejects.toMatchObject({ code: ERROR_CODES.RECIPE_NOT_FOUND });
  });
});

describe("recommend_recipes integration", () => {
  it("returns expected recommendations and evidence for each fixture", async () => {
    const cache = await seedCache();
    const node12 = await handleRecommendRecipes(recommendRecipesInputSchema.parse({ repoPath: fixturePath("node12-express-no-tests") }), { cache });
    const node12Runtime = node12.recommendations.find((item) => item.recipeId === "node-12-to-18");
    expect(node12Runtime).toMatchObject({ priority: "high", confidence: "high", risk: "high" });
    expect(node12Runtime?.evidence.some((item) => item.includes("Node.js 12 detected"))).toBe(true);
    expect(node12.recommendations.map((item) => item.recipeId)).toContain("replace-request-with-fetch");

    const node14 = await handleRecommendRecipes(recommendRecipesInputSchema.parse({ repoPath: fixturePath("node14-react-jest") }), { cache });
    expect(node14.recommendations.map((item) => item.recipeId)).toEqual(
      expect.arrayContaining(["node-14-to-20", "jest-26-to-29"])
    );

    const next = await handleRecommendRecipes(recommendRecipesInputSchema.parse({ repoPath: fixturePath("typescript-nextjs") }), { cache });
    expect(Array.isArray(next.recommendations)).toBe(true);

    const deprecatedRequest = await handleRecommendRecipes(
      recommendRecipesInputSchema.parse({ repoPath: fixturePath("deprecated-request-package") }),
      { cache }
    );
    expect(deprecatedRequest.recommendations.map((item) => item.recipeId)).toContain("replace-request-with-fetch");

    const lockfiles = await handleRecommendRecipes(recommendRecipesInputSchema.parse({ repoPath: fixturePath("multiple-lockfiles") }), { cache });
    expect(Array.isArray(lockfiles.recommendations)).toBe(true);
  });
});

describe("generate_migration_plan integration", () => {
  it("builds ordered steps with a safety baseline for weak tests", async () => {
    const cache = await seedCache();
    const plan = await handleGenerateMigrationPlan(
      generateMigrationPlanInputSchema.parse({ repoPath: fixturePath("node12-express-no-tests") }),
      { cache }
    );
    expect("steps" in plan).toBe(true);
    if ("steps" in plan) {
      expect(plan.title).toBe("Migration Plan for legacy-api");
      expect(plan.steps[0]).toMatchObject({
        order: 1,
        title: "Create migration safety baseline",
        type: "practice"
      });
      const runtime = plan.steps.find((step) => step.type === "runtime");
      expect(runtime?.recipeIds).toContain("node-12-to-18");
      expect(runtime?.validation.length).toBeGreaterThan(0);
      expect(runtime?.rollback.length).toBeGreaterThan(0);
      expect(plan.steps[plan.steps.length - 1]?.type).toBe("validation");
    }
  });
});

describe("generate_report integration", () => {
  it("writes files, protects existing files, and blocks unsafe paths", async () => {
    const cache = await seedCache();
    const repoPath = await mkdtemp(path.join(tempRoot, "report-repo-"));
    await copyFile(path.join(fixturesDir, "node12-express-no-tests", "package.json"), path.join(repoPath, "package.json"));
    await copyFile(path.join(fixturesDir, "node12-express-no-tests", "Dockerfile"), path.join(repoPath, "Dockerfile"));

    const report = await handleGenerateReport(generateReportInputSchema.parse({ repoPath }), { cache });
    expect(report.files.length).toBeGreaterThanOrEqual(9);
    expect(report.files.map((file) => file.type)).toEqual(
      expect.arrayContaining([
        "report",
        "migration-plan",
        "findings",
        "known-issues",
        "tasks",
        "tickets",
        "decisions",
        "state",
        "recipes"
      ])
    );
    expect(await readFile(report.files[0]!.path, "utf8")).toContain("# MigrateMate Repository Report");

    await expect(handleGenerateReport(generateReportInputSchema.parse({ repoPath }), { cache })).rejects.toMatchObject({
      code: ERROR_CODES.REPORT_FILE_EXISTS
    });
    const overwritten = await handleGenerateReport(generateReportInputSchema.parse({ repoPath, overwrite: true }), { cache });
    expect(overwritten.files.length).toBeGreaterThanOrEqual(9);
    await expect(
      handleGenerateReport(generateReportInputSchema.parse({ repoPath, outputPath: "../outside" }), { cache })
    ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_PATH_UNSAFE });
  });
});

describe("MCP server integration (tools/list and doctor)", () => {
  it("lists exactly 18 tools including doctor, capture_golden_master, verify_equivalence, and generate_port_plan", async () => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createServer();
    const client = new Client({ name: "integration-test", version: "0.1.0" }, { capabilities: {} });
    const freshRepo = await mkdtemp(path.join(tempRoot, "doctor-fresh-"));

    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      const listResult = await client.listTools();
      const names = listResult.tools.map((t) => t.name);
      expect(names).toHaveLength(18);
      expect(names).toContain("doctor");
      expect(names).toContain("capture_golden_master");
      expect(names).toContain("verify_equivalence");
      expect(names).toContain("generate_port_plan");

      const doctorResult = await client.callTool({
        name: "doctor",
        arguments: { repoPath: freshRepo }
      });
      const content = doctorResult.content as Array<{ type: string; text: string }>;
      const payload = JSON.parse(content[0]!.text) as {
        status: string;
        checks: Array<{ id: string; status: string }>;
        summary: string;
      };
      expect(["ok", "warn"]).toContain(payload.status);
      expect(payload.checks.map((c) => c.id)).toEqual([
        "node-version",
        "git",
        "server-version",
        "bundled-assets",
        "recipe-indexes",
        "recipe-cache",
        "workspace"
      ]);
      expect(payload.checks.find((c) => c.id === "workspace")?.status).toBe("ok");
      expect(payload.summary).toContain("doctor:");
    } finally {
      await client.close();
      await server.close();
    }
  });
});
