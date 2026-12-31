import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ECOSYSTEMS, type Ecosystem } from "../../src/ecosystems.js";
import {
  createProfileRegistry,
  getProfile,
  listProfiles,
  profileRegistry,
  REGISTERED_PROFILES,
  type ProfileDefinition
} from "../../src/profiles/index.js";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(testDir, "..", "..", "src");
const repoRoot = path.resolve(testDir, "..", "..", "..", "..");

const FROZEN_ECOSYSTEMS = [
  "javascript",
  "typescript",
  "python",
  "java",
  "php",
  "dotnet",
  "ruby",
  "go",
  "rust",
  "c",
  "cpp",
  "perl",
  "swift",
  "dart",
  "database",
  "general"
] as const;

describe("ecosystem profile registry contract", () => {
  it("preserves the exact pre-refactor ECOSYSTEMS values and order", () => {
    expect([...ECOSYSTEMS]).toEqual([...FROZEN_ECOSYSTEMS]);
    expect([...profileRegistry.ids]).toEqual([...FROZEN_ECOSYSTEMS]);
    // Compile-time check that Ecosystem remains a literal union matching the frozen tuple.
    const checkLiteral: Ecosystem = "javascript";
    expect(profileRegistry.has(checkLiteral)).toBe(true);
  });

  it("registers unique IDs and rejects duplicates", () => {
    const ids = listProfiles().map((profile) => profile.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(() =>
      createProfileRegistry([REGISTERED_PROFILES[0], REGISTERED_PROFILES[0]])
    ).toThrow(/Duplicate ecosystem profile id/);
  });

  it("validates every profile shape and capability metadata", () => {
    for (const profile of listProfiles()) {
      expect(profile.id.length).toBeGreaterThan(0);
      expect(profile.label.length).toBeGreaterThan(0);
      expect(["deepAnalyzer", "genericOnly"]).toContain(profile.capabilities.analyzer);
      expect(["supported", "none"]).toContain(profile.capabilities.dependencyGraph);
      expect(["supported", "partial", "none"]).toContain(profile.capabilities.seamDetection);
      expect(["present", "none"]).toContain(profile.capabilities.recipeCoverage);
      expect(getProfile(profile.id)).toBe(profile);

      const expectedRecipeIndex = path.join(repoRoot, "recipes", profile.id, "index.json");
      expect(profile.capabilities.recipeCoverage).toBe(
        existsSync(expectedRecipeIndex) ? "present" : "none"
      );
    }
  });

  it("matches declared analyzer and detector capabilities to actual code", () => {
    expect(getProfile("javascript")?.capabilities.analyzer).toBe("deepAnalyzer");
    for (const profile of listProfiles()) {
      if (profile.id !== "javascript") {
        expect(profile.capabilities.analyzer).toBe("genericOnly");
      }
    }

    const depGraphSupported = listProfiles()
      .filter((profile) => profile.capabilities.dependencyGraph === "supported")
      .map((profile) => profile.id);
    expect(depGraphSupported).toEqual(["javascript", "typescript", "python", "php", "c"]);

    const seamSupported = listProfiles()
      .filter((profile) => profile.capabilities.seamDetection === "supported")
      .map((profile) => profile.id);
    expect(seamSupported).toEqual(["javascript", "typescript", "php"]);
  });

  it("resolves every referenced module and covers every existing detector module", () => {
    const referenced = new Set<string>();
    for (const profile of listProfiles() as readonly ProfileDefinition[]) {
      const refs = [
        profile.analyzerRef,
        ...(profile.detectorRefs ?? []),
        profile.dependencyExtractorRef,
        profile.seamHeuristicRef,
        profile.metricExtractorRef
      ].filter((ref): ref is string => Boolean(ref));

      for (const ref of refs) {
        referenced.add(ref);
        expect(existsSync(path.join(srcDir, `${ref}.ts`)), `Missing module ${ref}.ts`).toBe(true);
      }
    }

    const jsDetectors = readdirSync(path.join(srcDir, "analyzers", "javascript"))
      .filter((file) => file.endsWith(".ts") && file !== "types.ts")
      .map((file) => `analyzers/javascript/${file.replace(/\.ts$/, "")}`);
    const genericDetectors = readdirSync(path.join(srcDir, "analyzers", "generic"))
      .filter((file) => file.endsWith(".ts"))
      .map((file) => `analyzers/generic/${file.replace(/\.ts$/, "")}`);
    const sharedAnalyzers = [
      "analyzers/dependencyGraphAnalyzer",
      "analyzers/seamAnalyzer",
      "analyzers/codeMetrics",
      "analyzers/gitBehavioralAnalyzer"
    ];

    for (const moduleRef of [...jsDetectors, ...genericDetectors, ...sharedAnalyzers]) {
      expect(referenced.has(moduleRef), `Unreachable detector module: ${moduleRef}`).toBe(true);
    }
  });

  it("supports registering a new profile in an isolated registry without leaking", () => {
    const fixtureProfile: ProfileDefinition<"zig-fixture"> = {
      id: "zig-fixture",
      label: "Zig Fixture",
      manifests: ["build.zig"],
      analyzerRef: "analyzers/generic/analyzeGenericRepo",
      detectorRefs: ["analyzers/generic/genericDetectors"],
      capabilities: {
        analyzer: "genericOnly",
        dependencyGraph: "none",
        seamDetection: "none",
        recipeCoverage: "none"
      }
    };

    const isolated = createProfileRegistry([...REGISTERED_PROFILES, fixtureProfile]);
    expect(isolated.has("zig-fixture")).toBe(true);
    expect(isolated.get("zig-fixture")?.manifests).toEqual(["build.zig"]);
    expect(isolated.get("zig-fixture")?.capabilities.analyzer).toBe("genericOnly");
    expect(isolated.ids.length).toBe(REGISTERED_PROFILES.length + 1);

    // Must not leak into the exported global registry or public ECOSYSTEMS enum.
    expect(profileRegistry.has("zig-fixture")).toBe(false);
    expect(ECOSYSTEMS as readonly string[]).not.toContain("zig-fixture");
  });
});
