import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectCBuildInfo, extractCIncludes, resolveCInclude } from "../../src/analyzers/c/cIncludeExtractor.js";
import { loadBundledRecipeIndex } from "../../src/recipes/bundledRecipes.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import { handleAnalyzeRepository } from "../../src/tools/analyzeRepository.js";
import { handleMapDependencies } from "../../src/tools/mapDependencies.js";
import { handleRecommendRecipes } from "../../src/tools/recommendRecipes.js";
import { handleRefreshRecipes } from "../../src/tools/refreshRecipes.js";
import {
  analyzeRepositoryInputSchema,
  mapDependenciesInputSchema,
  recommendRecipesInputSchema,
  refreshRecipesInputSchema
} from "../../src/tools/schemas.js";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const cFixturePath = path.resolve(testDir, "..", "fixtures", "c-project");

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-c-profile-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("C ecosystem profile and #include dependency graph", () => {
  it("handles every planted defect and semantic rule in tests/fixtures/c-project", async () => {
    const graph = await handleMapDependencies(
      mapDependenciesInputSchema.parse({ repoPath: cFixturePath })
    );

    // 1. Entrypoints vs orphans: Makefile-listed TUs and main() are entrypoints, never orphans.
    expect(graph.entrypoints).toEqual(expect.arrayContaining(["src/main.c", "src/parser.c"]));
    expect(graph.orphanCandidates).not.toContain("src/main.c");
    expect(graph.orphanCandidates).not.toContain("src/parser.c");

    // Unlisted TU is flagged only as low-confidence candidate; unreferenced header is normal confidence.
    expect(graph.orphanCandidates).toContain("src/unused.c");
    expect(graph.orphanCandidates).toContain("include/orphan.h");
    expect(graph.orphanDetails).toEqual(
      expect.arrayContaining([
        { file: "src/unused.c", confidence: "low", reason: "unlisted-translation-unit" },
        { file: "include/orphan.h", confidence: "normal", reason: "unreferenced-header" }
      ])
    );

    // 2. Guarded vs unguarded header cycles have distinct severity annotations.
    const guarded = graph.cycleDetails?.find((c) => c.nodes.includes("include/guarded_a.h"));
    const unguarded = graph.cycleDetails?.find((c) => c.nodes.includes("include/raw_a.h"));
    expect(guarded).toMatchObject({ guarded: true, severity: "low" });
    expect(unguarded).toMatchObject({ guarded: false, severity: "normal" });

    // 3. System headers (<stdio.h>, <iostream>) are excluded from internal edges and unresolved.
    const allEdgeTargets = graph.edges.map((e) => e.to);
    expect(allEdgeTargets.some((t) => t.includes("stdio.h") || t.includes("iostream"))).toBe(false);
    expect(graph.unresolved?.some((u) => u.target.includes("stdio.h") || u.target.includes("iostream"))).toBe(false);

    // 4. Dead #if 0 and commented-out includes are skipped completely.
    const allMentioned = [
      ...allEdgeTargets,
      ...(graph.unresolved?.map((u) => u.target) ?? [])
    ];
    expect(allMentioned).not.toContain("dead_branch.h");
    expect(allMentioned).not.toContain("line_comment.h");
    expect(allMentioned).not.toContain("block_comment.h");

    // 5. Macro include is recorded in unresolved with file and exact 1-indexed line.
    expect(graph.unresolvedCount).toBe(1);
    expect(graph.unresolved).toEqual([
      {
        from: "src/main.c",
        target: "PLATFORM_HEADER",
        line: 7,
        form: "macro",
        reason: "macro-include"
      }
    ]);

    // 6. Resolution confidence distinguishes relative vs -I include-path.
    expect(graph.edgeDetails).toEqual(
      expect.arrayContaining([
        { from: "src/main.c", to: "include/types.h", confidence: "include-path" },
        { from: "include/parser.h", to: "include/types.h", confidence: "resolved" },
        { from: "include/guarded_a.h", to: "include/guarded_b.h", confidence: "resolved" }
      ])
    );

    // 7. High fan-in hub and header/source pairing.
    expect(graph.sharedHubs[0]).toMatchObject({ file: "include/types.h", dependents: 4 });
    expect(graph.headerSourcePairs).toEqual([{ source: "src/parser.c", header: "include/parser.h" }]);

    // 8. Language standard c99 detected from Makefile.
    expect(graph.cBuildInfo).toMatchObject({
      standards: ["c99"],
      standardSources: ["Makefile"],
      includeDirs: ["include"],
      buildFiles: ["Makefile"],
      compileCommandsPresent: false
    });
    expect(graph.markdown).toContain("## Unresolved Includes");
    expect(graph.markdown).toContain("guarded header cycle, low severity");
    expect(graph.markdown).toContain("unguarded cycle, normal severity");
  });

  it("prioritizes compile_commands.json over Makefile for -std and -I flags", async () => {
    const repo = path.join(tempRoot, "c-cc");
    await mkdir(path.join(repo, "alt_inc"), { recursive: true });
    await writeFile(path.join(repo, "Makefile"), "CFLAGS = -std=c99 -Iinclude\nSRCS = main.c\n");
    await writeFile(
      path.join(repo, "compile_commands.json"),
      JSON.stringify([
        { directory: repo, command: "cc -std=c11 -Ialt_inc -c main.c", file: "main.c" }
      ])
    );

    const info = await detectCBuildInfo(repo);
    expect(info.compileCommandsPresent).toBe(true);
    expect(info.standards).toEqual(["c11"]);
    expect(info.standardSources).toEqual(["compile_commands.json"]);
    expect(info.includeDirs[0]).toBe("alt_inc");
    expect(info.listedSources).toContain("main.c");
  });

  it("parses CMakeLists.txt and meson.build source membership and standards", async () => {
    const cmakeRepo = path.join(tempRoot, "c-cmake");
    await mkdir(cmakeRepo, { recursive: true });
    await writeFile(
      path.join(cmakeRepo, "CMakeLists.txt"),
      [
        "set(CMAKE_C_STANDARD 17)",
        "add_executable(app src/entry.c src/core.c)",
        "target_include_directories(app PRIVATE include)"
      ].join("\n")
    );
    const cmakeInfo = await detectCBuildInfo(cmakeRepo);
    expect(cmakeInfo.standards).toEqual(["c17"]);
    expect(cmakeInfo.listedSources).toEqual(["src/core.c", "src/entry.c"]);
    expect(cmakeInfo.includeDirs).toContain("include");

    const mesonRepo = path.join(tempRoot, "c-meson");
    await mkdir(mesonRepo, { recursive: true });
    await writeFile(
      path.join(mesonRepo, "meson.build"),
      "project('demo', 'c', default_options : ['c_std=c11'])\nexecutable('demo', 'src/main.c', include_directories('inc'))\n"
    );
    const mesonInfo = await detectCBuildInfo(mesonRepo);
    expect(mesonInfo.standards).toEqual(["c11"]);
    expect(mesonInfo.listedSources).toEqual(["src/main.c"]);
    expect(mesonInfo.includeDirs).toContain("inc");
  });

  it("treats angle-bracket project headers inside -I as include-path and C++ stdlib as system", () => {
    const known = new Set(["include/custom.h"]);
    const includes = extractCIncludes('#include <custom.h>\n#include <iostream>\n#include "missing.h"\n');
    expect(resolveCInclude("src/a.c", includes[0]!, known, ["include"])).toEqual({
      status: "resolved",
      target: "include/custom.h",
      confidence: "include-path"
    });
    expect(resolveCInclude("src/a.c", includes[1]!, known, ["include"])).toEqual({ status: "system" });
    expect(resolveCInclude("src/a.c", includes[2]!, known, ["include"])).toEqual({
      status: "unresolved",
      reason: "not-found"
    });
  });

  it("wires C standard detection, recommendations, and graceful refresh_recipes offline", async () => {
    const analysis = await handleAnalyzeRepository(
      analyzeRepositoryInputSchema.parse({ repoPath: cFixturePath })
    );
    expect(analysis.ecosystem).toBe("c");
    expect(analysis.runtime.versions?.c).toBe("c99");
    expect(analysis.runtime.sources).toContain("Makefile");
    expect(analysis.warnings?.[0]).toContain("No recognized project manifest");

    const recs = await handleRecommendRecipes(
      recommendRecipesInputSchema.parse({ repoPath: cFixturePath })
    );
    const recIds = recs.recommendations.map((r) => r.recipeId);
    expect(recIds).toContain("autotools-make-to-cmake");
    expect(recIds).toContain("golden-master-approval-testing");

    const emptyCacheDir = path.join(tempRoot, "refresh-cache");
    const prevCacheDir = process.env.MIGRATEMATE_CACHE_DIR;
    process.env.MIGRATEMATE_CACHE_DIR = emptyCacheDir;
    try {
      const cache = new RecipeCache();
      await expect(
        handleRefreshRecipes(refreshRecipesInputSchema.parse({ ecosystem: "c" }), {
          cache,
          source: {
            name: "offline-test",
            getIndex: async () => {
              throw new Error("offline");
            },
            getRecipe: async () => {
              throw new Error("offline");
            }
          }
        })
      ).rejects.toThrow(/No cached recipe index exists for c/);

      const bundledC = loadBundledRecipeIndex("c");
      expect(bundledC).not.toBeNull();
      const refreshed = await handleRefreshRecipes(refreshRecipesInputSchema.parse({ ecosystem: "c" }), {
        cache,
        source: {
          name: "bundled-mock",
          getIndex: async () => bundledC!,
          getRecipe: async () => "# stub"
        }
      });
      expect(refreshed.ecosystem).toBe("c");
      expect(refreshed.updated).toBe(true);
      expect(refreshed.recipeCount).toBe(bundledC!.recipes.length);
    } finally {
      if (prevCacheDir === undefined) {
        delete process.env.MIGRATEMATE_CACHE_DIR;
      } else {
        process.env.MIGRATEMATE_CACHE_DIR = prevCacheDir;
      }
    }
  });
});
