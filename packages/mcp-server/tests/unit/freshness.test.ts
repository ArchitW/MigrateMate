import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { computeFreshnessFindings, type EndOfLifeCycle } from "../../src/recipes/freshness.js";
import { runFreshnessCheck } from "../../scripts/checkRecipeFreshness.js";

const TODAY = "2026-12-30";

function makeMeta(overrides: Record<string, unknown> = {}) {
  return {
    id: "node-example",
    path: "recipes/javascript/runtime/node-example.md",
    verifiedAt: TODAY,
    freshness: { product: "nodejs", cycle: "24" },
    ...overrides
  };
}

describe("computeFreshnessFindings", () => {
  it("flags string eol date in the past as targets-eol-runtime", () => {
    const cycles: EndOfLifeCycle[] = [{ cycle: "20", eol: "2026-04-30" }];
    const findings = computeFreshnessFindings(makeMeta({ freshness: { product: "nodejs", cycle: "20" } }), cycles, TODAY);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ code: "targets-eol-runtime", severity: "warn" });
    expect(findings[0]?.message).toContain("targets EOL runtime");
  });

  it("flags string eol date within 180 days boundary and ignores dates beyond 180 days", () => {
    const boundary = computeFreshnessFindings(
      makeMeta({ freshness: { product: "nodejs", cycle: "22" } }),
      [{ cycle: "22", eol: "2027-06-28" }], // exactly 180 days after 2026-12-30
      TODAY
    );
    expect(boundary).toHaveLength(1);
    expect(boundary[0]).toMatchObject({ code: "target-approaching-eol", severity: "warn", daysUntilEol: 180 });
    expect(boundary[0]?.message).toContain("target approaching EOL");

    const beyond = computeFreshnessFindings(
      makeMeta({ freshness: { product: "nodejs", cycle: "22" } }),
      [{ cycle: "22", eol: "2027-06-29" }], // 181 days after 2026-12-30
      TODAY
    );
    expect(beyond).toEqual([]);
  });

  it("handles boolean eol true (EOL) and false (skip EOL check)", () => {
    const eolTrue = computeFreshnessFindings(makeMeta(), [{ cycle: "24", eol: true }], TODAY);
    expect(eolTrue).toHaveLength(1);
    expect(eolTrue[0]).toMatchObject({ code: "targets-eol-runtime", severity: "warn", eol: true });

    const eolFalse = computeFreshnessFindings(makeMeta(), [{ cycle: "24", eol: false }], TODAY);
    expect(eolFalse).toEqual([]);

    const eolFalseStale = computeFreshnessFindings(
      makeMeta({ verifiedAt: "2026-01-01" }),
      [{ cycle: "24", eol: false }],
      TODAY
    );
    expect(eolFalseStale).toHaveLength(1);
    expect(eolFalseStale[0]).toMatchObject({ code: "research-unverified-or-stale", severity: "warn" });
  });

  it("flags missing or stale verifiedAt and passes fresh verifiedAt", () => {
    const cycles: EndOfLifeCycle[] = [{ cycle: "24", eol: "2028-04-30" }];
    const missing = computeFreshnessFindings(makeMeta({ verifiedAt: undefined }), cycles, TODAY);
    expect(missing).toHaveLength(1);
    expect(missing[0]).toMatchObject({ code: "research-unverified-or-stale", severity: "warn" });
    expect(missing[0]?.message).toContain("research unverified/stale");

    const stale = computeFreshnessFindings(makeMeta({ verifiedAt: "2026-07-02" }), cycles, TODAY); // 181 days ago
    expect(stale).toHaveLength(1);
    expect(stale[0]).toMatchObject({ code: "research-unverified-or-stale", severity: "warn", daysSinceVerified: 181 });

    const freshBoundary = computeFreshnessFindings(makeMeta({ verifiedAt: "2026-07-03" }), cycles, TODAY); // 180 days ago
    expect(freshBoundary).toEqual([]);
  });

  it("skips recipes with no freshness mapping", () => {
    const findings = computeFreshnessFindings(
      makeMeta({ freshness: undefined, verifiedAt: undefined }),
      [{ cycle: "24", eol: true }],
      TODAY
    );
    expect(findings).toEqual([]);
  });
});

describe("runFreshnessCheck CLI wrapper", () => {
  let tempRoot: string;

  beforeAll(async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-freshness-"));
  });

  afterAll(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  it("degrades gracefully with exit 0 on fetch failure and fails only under --strict", async () => {
    const repoRoot = await mkdtemp(path.join(tempRoot, "offline-"));
    const recipesDir = path.join(repoRoot, "recipes");
    const { mkdir } = await import("node:fs/promises");
    await mkdir(path.join(recipesDir, "javascript", "runtime"), { recursive: true });
    await writeFile(
      path.join(recipesDir, "javascript", "runtime", "node-14-to-20.md"),
      [
        "---",
        "id: node-14-to-20",
        'verifiedAt: "2026-12-30"',
        "freshness:",
        "  product: nodejs",
        '  cycle: "20"',
        "---",
        "# Node 14 to 20"
      ].join("\n")
    );
    await writeFile(path.join(recipesDir, "README.md"), "# Skip README\n");

    const logs: string[] = [];
    const failingFetch = vi.fn(async () => {
      throw new Error("network down");
    });

    const summaryPath = path.join(repoRoot, "step-summary.md");
    const defaultRun = await runFreshnessCheck({
      repoRoot,
      recipesRoot: recipesDir,
      today: TODAY,
      strict: false,
      ci: true,
      stepSummaryPath: summaryPath,
      fetchImpl: failingFetch as unknown as typeof fetch,
      log: (line) => logs.push(line)
    });
    expect(defaultRun.exitCode).toBe(0);
    expect(defaultRun.productsFetched).toBe(1);
    expect(defaultRun.fetchWarnings[0]).toContain("could not check nodejs");
    expect(logs.some((line) => line.includes("::warning::could not check nodejs"))).toBe(true);
    expect(await readFile(summaryPath, "utf8")).toContain("could not check nodejs");

    const strictRun = await runFreshnessCheck({
      repoRoot,
      recipesRoot: recipesDir,
      today: TODAY,
      strict: true,
      ci: false,
      fetchImpl: failingFetch as unknown as typeof fetch,
      log: () => undefined
    });
    expect(strictRun.exitCode).toBe(1);
  });

  it("caches one fetch per product and flags EOL warnings in strict mode", async () => {
    const repoRoot = await mkdtemp(path.join(tempRoot, "cached-"));
    const recipesDir = path.join(repoRoot, "recipes");
    const { mkdir } = await import("node:fs/promises");
    await mkdir(path.join(recipesDir, "javascript", "runtime"), { recursive: true });
    for (const cycle of ["18", "20"]) {
      await writeFile(
        path.join(recipesDir, "javascript", "runtime", `node-${cycle}.md`),
        [
          "---",
          `id: node-${cycle}`,
          'verifiedAt: "2026-12-30"',
          "freshness:",
          "  product: nodejs",
          `  cycle: "${cycle}"`,
          "---",
          "# Runtime"
        ].join("\n")
      );
    }

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => [
        { cycle: "18", eol: "2025-04-30" },
        { cycle: "20", eol: "2026-04-30" }
      ]
    }));

    const result = await runFreshnessCheck({
      repoRoot,
      recipesRoot: recipesDir,
      today: TODAY,
      strict: true,
      ci: true,
      fetchImpl: fetchMock as unknown as typeof fetch,
      log: () => undefined
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.exitCode).toBe(1);
    expect(result.findings.map((f) => f.recipeId).sort()).toEqual(["node-18", "node-20"]);
  });
});
