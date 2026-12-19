import { describe, expect, it } from "vitest";
import { filterRecipes, searchRecipes } from "../../src/recipes/recipeSearch.js";
import type { RecipeIndex, RecipeIndexEntry } from "../../src/recipes/recipeTypes.js";

function entry(overrides: Partial<RecipeIndexEntry> & { id: string; title: string }): RecipeIndexEntry {
  return {
    description: "Generic migration recipe description.",
    path: `recipes/javascript/${overrides.id}.md`,
    category: "general",
    risk: "low",
    status: "stable",
    requiresTests: false,
    tags: [],
    ...overrides
  };
}

function makeIndex(): RecipeIndex {
  return {
    schemaVersion: "0.1",
    ecosystem: "javascript",
    generatedAt: "2026-12-19T00:00:00.000Z",
    source: { name: "official", repo: "migratemate/migratemate", branch: "main", basePath: "recipes" },
    recipes: [
      entry({
        id: "node-12-to-18",
        title: "Upgrade Node.js 12 to Node.js 18",
        description: "Upgrade the Node.js runtime.",
        category: "runtime",
        risk: "high",
        status: "stable",
        tags: ["node", "runtime"],
        source: { name: "node", versionRange: "12.x" },
        target: { name: "node", versionRange: "18.x" }
      }),
      entry({
        id: "replace-request-with-fetch",
        title: "Replace deprecated request package with fetch",
        description: "Move away from the request package.",
        category: "library",
        risk: "medium",
        status: "stable",
        requiresTests: true,
        tags: ["request", "fetch", "deprecated"],
        source: { name: "request", versionRange: "*" },
        target: { name: "fetch", versionRange: "native-or-undici" }
      }),
      entry({
        id: "jest-26-to-29",
        title: "Upgrade Jest 26 to Jest 29",
        description: "Upgrade the Jest test runner.",
        category: "testing",
        risk: "medium",
        status: "draft",
        tags: ["jest", "testing"]
      }),
      entry({
        id: "add-characterization-tests",
        title: "Add characterization tests",
        description: "Capture current behavior with tests before refactoring.",
        category: "practice",
        risk: "low",
        status: "stable",
        tags: ["testing", "practice"]
      })
    ]
  };
}

describe("filterRecipes", () => {
  it("searches id, title, description, category, tags, and source/target names case-insensitively", () => {
    const index = makeIndex();
    expect(filterRecipes(index, { ecosystem: "javascript", query: "NODE" }).map((r) => r.id)).toContain("node-12-to-18");
    expect(filterRecipes(index, { ecosystem: "javascript", query: "Capture CURRENT" }).map((r) => r.id)).toEqual([
      "add-characterization-tests"
    ]);
    expect(filterRecipes(index, { ecosystem: "javascript", query: "fetch" }).map((r) => r.id)).toEqual([
      "replace-request-with-fetch"
    ]);
    expect(filterRecipes(index, { ecosystem: "javascript", query: "testing" }).map((r) => r.id)).toEqual([
      "add-characterization-tests"
    ]);
  });

  it("sorts query matches by relevance", () => {
    const index = makeIndex();
    const matches = filterRecipes(index, { ecosystem: "javascript", query: "node" });
    expect(matches[0]?.id).toBe("node-12-to-18");
  });

  it("filters by exact category, risk, and status", () => {
    const index = makeIndex();
    expect(filterRecipes(index, { ecosystem: "javascript", category: "runtime" }).map((r) => r.id)).toEqual([
      "node-12-to-18"
    ]);
    expect(filterRecipes(index, { ecosystem: "javascript", risk: "medium" }).map((r) => r.id)).toEqual([
      "replace-request-with-fetch"
    ]);
    expect(filterRecipes(index, { ecosystem: "javascript", status: "stable", tags: ["testing"] }).map((r) => r.id)).toEqual([
      "add-characterization-tests"
    ]);
  });

  it("matches any requested tag", () => {
    const index = makeIndex();
    expect(
      filterRecipes(index, { ecosystem: "javascript", tags: ["fetch", "does-not-exist"] }).map((r) => r.id)
    ).toEqual(["replace-request-with-fetch"]);
  });

  it("excludes drafts by default and includes them on request", () => {
    const index = makeIndex();
    expect(filterRecipes(index, { ecosystem: "javascript" }).map((r) => r.id)).not.toContain("jest-26-to-29");
    expect(filterRecipes(index, { ecosystem: "javascript", includeDrafts: true }).map((r) => r.id)).toContain(
      "jest-26-to-29"
    );
    expect(filterRecipes(index, { ecosystem: "javascript", status: "draft" }).map((r) => r.id)).toEqual([
      "jest-26-to-29"
    ]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterRecipes(makeIndex(), { ecosystem: "javascript", query: "zzz-no-match" })).toEqual([]);
  });
});

describe("searchRecipes", () => {
  it("uses a provided index directly", async () => {
    const result = await searchRecipes({ ecosystem: "javascript", category: "library" }, { index: makeIndex() });
    expect(result.matches.map((r) => r.id)).toEqual(["replace-request-with-fetch"]);
  });
});
