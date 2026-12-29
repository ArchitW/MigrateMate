import { afterEach, describe, expect, it, vi } from "vitest";
import { ERROR_CODES, MigrateMateError } from "../../src/utils/errors.js";
import { GitHubRecipeSource, buildRawGitHubUrl } from "../../src/recipes/githubRecipeSource.js";

const SOURCE_CONFIG = { repo: "migratemate/migratemate", branch: "main", basePath: "recipes" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("buildRawGitHubUrl", () => {
  it("builds a raw GitHub URL and strips leading slashes", () => {
    expect(buildRawGitHubUrl("owner/repo", "main", "/recipes/javascript/index.json")).toBe(
      "https://raw.githubusercontent.com/owner/repo/main/recipes/javascript/index.json"
    );
  });

  it("rejects invalid repo, branch, or traversal path", () => {
    expect(() => buildRawGitHubUrl("bad-repo", "main", "recipes/index.json")).toThrow(MigrateMateError);
    expect(() => buildRawGitHubUrl("owner/repo", "../main", "recipes/index.json")).toThrow(MigrateMateError);
    expect(() => buildRawGitHubUrl("owner/repo", "main", "recipes/../../secret")).toThrow(MigrateMateError);
    expect(() => buildRawGitHubUrl("owner/repo", "main", "recipes/index.json?raw=1")).toThrow(MigrateMateError);
  });
});

describe("GitHubRecipeSource", () => {
  it("downloads and parses the index from the expected URL", async () => {
    const index = { schemaVersion: "0.1", ecosystem: "javascript", generatedAt: "", source: {}, recipes: [] };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(index), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const source = new GitHubRecipeSource(SOURCE_CONFIG);
    await expect(source.getIndex("javascript")).resolves.toEqual(index);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://raw.githubusercontent.com/migratemate/migratemate/main/recipes/javascript/index.json"
    );
  });

  it("handles both repo-relative and basePath-relative recipe paths", () => {
    const source = new GitHubRecipeSource(SOURCE_CONFIG);
    expect(source.buildRecipeUrl("recipes/javascript/runtime/node-12-to-18.md")).toBe(
      "https://raw.githubusercontent.com/migratemate/migratemate/main/recipes/javascript/runtime/node-12-to-18.md"
    );
    expect(source.buildRecipeUrl("javascript/runtime/node-12-to-18.md")).toBe(
      "https://raw.githubusercontent.com/migratemate/migratemate/main/recipes/javascript/runtime/node-12-to-18.md"
    );
  });

  it("downloads recipe Markdown", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("# Recipe", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const source = new GitHubRecipeSource(SOURCE_CONFIG);
    await expect(source.getRecipe("recipes/javascript/runtime/node-12-to-18.md")).resolves.toBe("# Recipe");
  });

  it("throws RECIPE_INDEX_INVALID when the index is not valid JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{bad", { status: 200 })));
    const source = new GitHubRecipeSource(SOURCE_CONFIG);
    await expect(source.getIndex("javascript")).rejects.toMatchObject({ code: ERROR_CODES.RECIPE_INDEX_INVALID });
  });

  it("throws GITHUB_RAW_FETCH_FAILED on HTTP errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not found", { status: 404 })));
    const source = new GitHubRecipeSource(SOURCE_CONFIG);
    await expect(source.getIndex("javascript")).rejects.toMatchObject({ code: ERROR_CODES.GITHUB_RAW_FETCH_FAILED });
  });

  it("maps recipe HTTP errors to RECIPE_DOWNLOAD_FAILED", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("not found", { status: 404 })));
    const source = new GitHubRecipeSource(SOURCE_CONFIG);
    await expect(source.getRecipe("recipes/javascript/runtime/missing.md")).rejects.toMatchObject({
      code: ERROR_CODES.RECIPE_DOWNLOAD_FAILED
    });
  });

  it("throws NETWORK_REQUEST_FAILED when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const source = new GitHubRecipeSource(SOURCE_CONFIG);
    await expect(source.getRecipe("recipes/javascript/runtime/node-12-to-18.md")).rejects.toMatchObject({
      code: ERROR_CODES.NETWORK_REQUEST_FAILED
    });
  });

  it("applies default branch and basePath", () => {
    const source = new GitHubRecipeSource({ repo: "migratemate/migratemate" });
    expect(source.buildIndexUrl("javascript")).toBe(
      "https://raw.githubusercontent.com/migratemate/migratemate/main/recipes/javascript/index.json"
    );
  });
});

describe("MigrateMateError", () => {
  it("is an Error instance", () => {
    expect(new MigrateMateError(ERROR_CODES.RECIPE_NOT_FOUND, "x")).toBeInstanceOf(Error);
  });
});
