import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import type { GitRunner } from "../../src/skills/skillPullRequest.js";
import { handleRecommendRecipes } from "../../src/tools/recommendRecipes.js";
import { handleScaffoldSkill } from "../../src/tools/scaffoldSkill.js";
import { handleSubmitSkillPr } from "../../src/tools/submitSkillPr.js";
import {
  recommendRecipesInputSchema,
  refreshRecipesInputSchema,
  scaffoldSkillInputSchema,
  submitSkillPrInputSchema
} from "../../src/tools/schemas.js";
import { ERROR_CODES } from "../../src/utils/errors.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));
let tempRoot: string;
let exampleIndex: RecipeIndex;
let indexJson: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;
const originalGithubToken = process.env.GITHUB_TOKEN;
const originalGhToken = process.env.GH_TOKEN;

function fixturePath(name: string): string {
  return path.join(fixturesDir, name);
}

async function createJqueryRepo(): Promise<string> {
  const repoPath = await mkdtemp(path.join(tempRoot, "jquery-repo-"));
  await writeFile(
    path.join(repoPath, "package.json"),
    JSON.stringify(
      {
        name: "legacy-jquery",
        version: "1.0.0",
        dependencies: { jquery: "1.12.4" },
        scripts: { test: "echo ok" }
      },
      null,
      2
    )
  );
  return repoPath;
}

async function seedCache(): Promise<RecipeCache> {
  const cache = new RecipeCache();
  await cache.writeIndex("javascript", exampleIndex);
  return cache;
}

async function makeValidMarkdown(repoPath: string): Promise<{ markdown: string; recipePath: string }> {
  const scaffold = await handleScaffoldSkill(
    scaffoldSkillInputSchema.parse({ repoPath, dependency: "jquery", targetVersion: "3.x" }),
    { cache: await seedCache() }
  );
  const markdown = scaffold.skillMarkdown
    .replace("https://example.com/replace-with-real-source", "https://api.jquery.com/")
    .replace("YYYY-MM-DD", "2026-12-19");
  return { markdown, recipePath: scaffold.recipePath };
}

function makeFetch(response: { ok: boolean; status: number; body: string }) {
  return vi.fn(async () =>
    ({
      ok: response.ok,
      status: response.status,
      text: async () => response.body
    }) as Response
  );
}

function makeFakeGit(indexContent: string) {
  const calls: string[][] = [];
  let addedSkill: string | undefined;
  let addedIndex: RecipeIndex | undefined;
  const git = vi.fn(async (args: string[], options?: { cwd?: string }) => {
    calls.push(args);
    if (args[0] === "clone") {
      const dir = args[args.length - 1] as string;
      const indexDir = path.join(dir, "recipes", "javascript");
      await mkdir(indexDir, { recursive: true });
      await writeFile(path.join(indexDir, "index.json"), indexContent);
      return { stdout: "", stderr: "" };
    }
    if (args[0] === "config") {
      return { stdout: "", stderr: "" };
    }
    if (args.includes("rev-parse")) {
      return { stdout: "commit123\n", stderr: "" };
    }
    if (args[0] === "-c" && args.includes("commit")) {
      const cwd = options?.cwd as string;
      addedSkill = await readFile(
        path.join(cwd, "recipes", "javascript", "libraries", "upgrade-jquery-1-to-3.md"),
        "utf8"
      );
      addedIndex = JSON.parse(
        await readFile(path.join(cwd, "recipes", "javascript", "index.json"), "utf8")
      ) as RecipeIndex;
    }
    return { stdout: "", stderr: "" };
  });
  return {
    git: git as unknown as GitRunner,
    calls,
    getAddedSkill: () => addedSkill,
    getAddedIndex: () => addedIndex
  };
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-skills-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
  indexJson = await readFile(path.join(rootDir, "recipes", "javascript", "index.json"), "utf8");
  exampleIndex = JSON.parse(indexJson) as RecipeIndex;
});

beforeEach(async () => {
  await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
  delete process.env.GITHUB_TOKEN;
  delete process.env.GH_TOKEN;
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  if (originalGithubToken !== undefined) {
    process.env.GITHUB_TOKEN = originalGithubToken;
  }
  if (originalGhToken !== undefined) {
    process.env.GH_TOKEN = originalGhToken;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("missing skill detection", () => {
  it("reports dependencies without a covering skill and skips covered ones", async () => {
    const cache = await seedCache();
    const uncoveredRepo = await mkdtemp(path.join(tempRoot, "uncovered-"));
    await writeFile(
      path.join(uncoveredRepo, "package.json"),
      JSON.stringify({ name: "legacy-uncovered", dependencies: { backbone: "1.4.0" } })
    );
    const uncovered = await handleRecommendRecipes(
      recommendRecipesInputSchema.parse({ repoPath: uncoveredRepo }),
      { cache }
    );
    expect(uncovered.missingSkills).toContainEqual(
      expect.objectContaining({
        dependency: "backbone",
        version: "1.4.0",
        dependencyType: "dependencies"
      })
    );

    const repoPath = await createJqueryRepo();
    const jquery = await handleRecommendRecipes(
      recommendRecipesInputSchema.parse({ repoPath }),
      { cache }
    );
    expect(jquery.missingSkills.map((item) => item.dependency)).not.toContain("jquery");

    const node12 = await handleRecommendRecipes(
      recommendRecipesInputSchema.parse({ repoPath: fixturePath("node12-express-no-tests") }),
      { cache }
    );
    const names = node12.missingSkills.map((item) => item.dependency);
    expect(names).not.toContain("express");
    expect(names).not.toContain("request");
  });
});

describe("scaffold_skill", () => {
  it("returns a filled template with live-research instructions and an index entry", async () => {
    const cache = await seedCache();
    const repoPath = await createJqueryRepo();
    const result = await handleScaffoldSkill(
      scaffoldSkillInputSchema.parse({ repoPath, dependency: "jquery", targetVersion: "3.x" }),
      { cache }
    );
    expect(result.skillId).toBe("upgrade-jquery-1-to-3");
    expect(result.recipePath).toBe("recipes/javascript/libraries/upgrade-jquery-1-to-3.md");
    expect(result.indexPath).toBe("recipes/javascript/index.json");
    expect(result.indexEntry.id).toBe("upgrade-jquery-1-to-3");
    expect(result.indexEntry.path).toBe(result.recipePath);
    expect(result.skillMarkdown).toContain("id: upgrade-jquery-1-to-3");
    expect(result.skillMarkdown).toContain("## Research");
    expect(result.skillMarkdown).not.toContain("{{");
    expect(result.research.required).toBe(true);
    expect(result.research.instructions.some((item) => item.includes("Do not answer from your own memory"))).toBe(true);
    expect(result.research.suggestedQueries).toHaveLength(3);
    expect(result.nextSteps.some((item) => item.includes("submit_skill_pr"))).toBe(true);
    expect(result.nextSteps.some((item) => item.includes("confirmed: true"))).toBe(true);
  });

  it("rejects an unknown dependency and an existing skill id", async () => {
    const cache = await seedCache();
    const repoPath = await createJqueryRepo();
    await expect(
      handleScaffoldSkill(scaffoldSkillInputSchema.parse({ repoPath, dependency: "not-in-repo" }), { cache })
    ).rejects.toMatchObject({ code: ERROR_CODES.DEPENDENCY_NOT_FOUND });
    await expect(
      handleScaffoldSkill(
        scaffoldSkillInputSchema.parse({ repoPath, dependency: "jquery", skillId: "node-12-to-18" }),
        { cache }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_EXISTS });
  });
});

describe("submit_skill_pr", () => {
  it("returns a consent summary first and does nothing without confirmation", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown, recipePath } = await makeValidMarkdown(repoPath);
    const git = vi.fn() as unknown as GitRunner;
    const fetchMock = vi.fn() as unknown as typeof fetch;
    const result = await handleSubmitSkillPr(
      submitSkillPrInputSchema.parse({ skillMarkdown: markdown }),
      { git, fetch: fetchMock, token: "token" }
    );
    expect(result.status).toBe("consent_required");
    if (result.status === "consent_required") {
      expect(result.message).toContain("confirmed: true");
      expect(result.message).toContain("Show this summary to the user");
      expect(result.summary.repo).toBe("ArchitW/MigrateMate");
      expect(result.summary.baseBranch).toBe("main");
      expect(result.summary.branchName).toBe("skill/upgrade-jquery-1-to-3");
      expect(result.summary.files).toEqual([recipePath, "recipes/javascript/index.json"]);
      expect(result.summary.skill.id).toBe("upgrade-jquery-1-to-3");
    }
    expect(git).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires a real Research section with a URL and a check date", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown } = await makeValidMarkdown(repoPath);
    const noResearch = markdown.replace(/## Research[\s\S]*?## Migration Steps/, "## Migration Steps");
    await expect(
      handleSubmitSkillPr(submitSkillPrInputSchema.parse({ skillMarkdown: noResearch }))
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_RESEARCH_REQUIRED });

    const exampleOnly = markdown.replace("https://api.jquery.com/", "https://example.com/placeholder");
    await expect(
      handleSubmitSkillPr(submitSkillPrInputSchema.parse({ skillMarkdown: exampleOnly }))
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_RESEARCH_REQUIRED });

    const noDate = markdown.replace("2026-12-19", "today");
    await expect(
      handleSubmitSkillPr(submitSkillPrInputSchema.parse({ skillMarkdown: noDate }))
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_RESEARCH_REQUIRED });
  });

  it("rejects invalid frontmatter", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown } = await makeValidMarkdown(repoPath);
    const invalid = markdown.replace("category: library", "category: not-a-category");
    await expect(
      handleSubmitSkillPr(submitSkillPrInputSchema.parse({ skillMarkdown: invalid }))
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_INVALID });
  });

  it("pushes a branch and opens a pull request after confirmation", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown } = await makeValidMarkdown(repoPath);
    const fake = makeFakeGit(indexJson);
    const fetchMock = makeFetch({
      ok: true,
      status: 201,
      body: JSON.stringify({ html_url: "https://github.com/ArchitW/MigrateMate/pull/55", number: 55 })
    });
    const result = await handleSubmitSkillPr(
      submitSkillPrInputSchema.parse({ skillMarkdown: markdown, confirmed: true }),
      { git: fake.git, fetch: fetchMock as unknown as typeof fetch, token: "test-token" }
    );
    expect(result.status).toBe("created");
    if (result.status !== "consent_required") {
      expect(result.branch).toBe("skill/upgrade-jquery-1-to-3");
      expect(result.commitSha).toBe("commit123");
      expect(result.pullRequest).toEqual({
        url: "https://github.com/ArchitW/MigrateMate/pull/55",
        number: 55
      });
    }
    expect(fake.calls[0]).toEqual([
      "clone",
      "--depth",
      "1",
      "--branch",
      "main",
      "git@github.com:ArchitW/MigrateMate.git",
      expect.any(String)
    ]);
    expect(fake.calls.some((args) => args[0] === "push" && args.includes("skill/upgrade-jquery-1-to-3"))).toBe(true);
    expect(fake.getAddedSkill()).toContain("id: upgrade-jquery-1-to-3");
    expect(fake.getAddedIndex()?.recipes.map((entry) => entry.id)).toContain("upgrade-jquery-1-to-3");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.github.com/repos/ArchitW/MigrateMate/pulls");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
    const body = JSON.parse(String(init.body)) as Record<string, string>;
    expect(body).toMatchObject({
      head: "skill/upgrade-jquery-1-to-3",
      base: "main",
      title: "Add skill: Upgrade jquery from 1.12.4 to 3.x"
    });
  });

  it("returns the pushed branch with a manual compare link when no token exists", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown } = await makeValidMarkdown(repoPath);
    const fake = makeFakeGit(indexJson);
    const fetchMock = vi.fn();
    const result = await handleSubmitSkillPr(
      submitSkillPrInputSchema.parse({ skillMarkdown: markdown, confirmed: true }),
      { git: fake.git, fetch: fetchMock as unknown as typeof fetch, token: "" }
    );
    expect(result.status).toBe("pushed");
    if (result.status !== "consent_required") {
      expect(result.pullRequest).toBeNull();
      expect(result.compareUrl).toBe(
        "https://github.com/ArchitW/MigrateMate/compare/main...skill/upgrade-jquery-1-to-3?expand=1"
      );
      expect(result.warning).toContain("GITHUB_TOKEN");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports push and pull request failures", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown } = await makeValidMarkdown(repoPath);

    const failingPush = makeFakeGit(indexJson);
    const pushGit: GitRunner = async (args, options) => {
      if (args[0] === "push") {
        throw new Error("permission denied");
      }
      return failingPush.git(args, options);
    };
    await expect(
      handleSubmitSkillPr(
        submitSkillPrInputSchema.parse({ skillMarkdown: markdown, confirmed: true }),
        { git: pushGit, token: "test-token" }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_PUSH_FAILED });

    const fake = makeFakeGit(indexJson);
    const fetchMock = makeFetch({ ok: false, status: 422, body: JSON.stringify({ message: "Validation Failed" }) });
    await expect(
      handleSubmitSkillPr(
        submitSkillPrInputSchema.parse({ skillMarkdown: markdown, confirmed: true }),
        { git: fake.git, fetch: fetchMock as unknown as typeof fetch, token: "test-token" }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.GITHUB_PR_FAILED });
  });

  it("rejects a skill id that already exists in the remote index", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown } = await makeValidMarkdown(repoPath);
    const benchmarkIndex: RecipeIndex = {
      ...exampleIndex,
      recipes: [
        ...exampleIndex.recipes,
        {
          id: "upgrade-jquery-1-to-3",
          title: "Upgrade jquery from 1.12.4 to 3.x",
          description: "Existing skill",
          path: "recipes/javascript/libraries/upgrade-jquery-1-to-3.md",
          category: "library",
          risk: "medium",
          status: "draft",
          requiresTests: true,
          tags: ["jquery"]
        }
      ]
    };
    const fake = makeFakeGit(JSON.stringify(benchmarkIndex));
    await expect(
      handleSubmitSkillPr(
        submitSkillPrInputSchema.parse({ skillMarkdown: markdown, confirmed: true }),
        { git: fake.git, token: "test-token" }
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_EXISTS });
  });

  it("falls back to HTTPS when SSH clone fails and supports fork headRepo", async () => {
    const repoPath = await createJqueryRepo();
    const { markdown } = await makeValidMarkdown(repoPath);
    const fake = makeFakeGit(indexJson);
    const httpsGit: GitRunner = async (args, options) => {
      if (args[0] === "clone" && args.some((arg) => arg.startsWith("git@"))) {
        throw new Error("ssh denied");
      }
      return fake.git(args, options);
    };
    const fetchMock = makeFetch({
      ok: true,
      status: 201,
      body: JSON.stringify({ html_url: "https://github.com/ArchitW/MigrateMate/pull/56", number: 56 })
    });
    const result = await handleSubmitSkillPr(
      submitSkillPrInputSchema.parse({
        skillMarkdown: markdown,
        headRepo: "contributor/MigrateMate",
        confirmed: true
      }),
      { git: httpsGit, fetch: fetchMock as unknown as typeof fetch, token: "test-token" }
    );
    expect(result.status).toBe("created");
    expect(fake.calls.some((args) => args.includes("https://github.com/ArchitW/MigrateMate.git"))).toBe(true);
    expect(fake.calls.some((args) => args.includes("https://github.com/contributor/MigrateMate.git"))).toBe(true);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as Record<string, string>;
    expect(body.head).toBe("contributor:skill/upgrade-jquery-1-to-3");
  });

  it("rejects leading hyphens or traversal in git refs and source overrides", () => {
    expect(() => submitSkillPrInputSchema.parse({ skillMarkdown: "x", branchName: "-evil" })).toThrow();
    expect(() => submitSkillPrInputSchema.parse({ skillMarkdown: "x", baseBranch: "--upload-pack=bad" })).toThrow();
    expect(() =>
      refreshRecipesInputSchema.parse({
        ecosystem: "javascript",
        source: { repo: "invalid", branch: "../main" }
      })
    ).toThrow();
  });
});
