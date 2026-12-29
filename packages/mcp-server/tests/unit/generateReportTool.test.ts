import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import { handleGenerateReport } from "../../src/tools/generateReport.js";
import { handleUpdateTicket } from "../../src/tools/updateTicket.js";
import { generateReportInputSchema, updateTicketInputSchema } from "../../src/tools/schemas.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));
let tempRoot: string;
let repoPath: string;
let exampleIndex: RecipeIndex;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-report-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
  exampleIndex = JSON.parse(
    await readFile(path.join(rootDir, "recipes", "javascript", "index.json"), "utf8")
  ) as RecipeIndex;
});

beforeEach(async () => {
  await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
  repoPath = await mkdtemp(path.join(tempRoot, "repo-"));
  await copyFile(
    path.join(fixturesDir, "node12-express-no-tests", "package.json"),
    path.join(repoPath, "package.json")
  );
  await copyFile(path.join(fixturesDir, "node12-express-no-tests", "Dockerfile"), path.join(repoPath, "Dockerfile"));
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

function input(overrides: Record<string, unknown> = {}) {
  return generateReportInputSchema.parse({ repoPath, ...overrides });
}

describe("handleGenerateReport", () => {
  it("writes the incremental project workspace files under .migratemate", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    const result = await handleGenerateReport(input(), { cache });
    expect(result.repoPath).toBe(path.resolve(repoPath));
    expect(result.outputPath).toBe(path.join(path.resolve(repoPath), ".migratemate"));
    const types = result.files.map((entry) => entry.type);
    expect(types).toContain("report");
    expect(types).toContain("migration-plan");
    expect(types).toContain("findings");
    expect(types).toContain("known-issues");
    expect(types).toContain("tasks");
    expect(types).toContain("tickets");
    expect(types).toContain("decisions");
    expect(types).toContain("state");
    expect(types).toContain("recipes");

    const reportFile = result.files.find((entry) => entry.type === "report")!;
    const findingsFile = result.files.find((entry) => entry.type === "findings")!;
    const tasksFile = result.files.find((entry) => entry.type === "tasks")!;
    const recipesFile = result.files.find((entry) => entry.type === "recipes")!;
    expect(await readFile(reportFile.path, "utf8")).toContain("# MigrateMate Repository Report");
    expect(await readFile(findingsFile.path, "utf8")).toContain("## Code Metrics & Delta");
    expect(await readFile(tasksFile.path, "utf8")).toContain("T-001");
    expect(await readFile(recipesFile.path, "utf8")).toContain("node-12-to-18");
  });

  it("skips recommended-recipes.md when includeRecipes is false", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    const result = await handleGenerateReport(input({ includeRecipes: false }), { cache });
    expect(result.files.map((file) => file.type)).not.toContain("recipes");
    expect(result.files.map((file) => file.type)).toEqual(
      expect.arrayContaining(["report", "migration-plan", "findings", "known-issues", "tasks", "tickets", "decisions", "state"])
    );
  });

  it("enforces test-first gates, tracks metric deltas, and preserves manual logs across overwrite=true", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    await handleGenerateReport(input(), { cache });
    await expect(handleGenerateReport(input(), { cache })).rejects.toMatchObject({
      code: ERROR_CODES.REPORT_FILE_EXISTS
    });

    await expect(
      handleUpdateTicket(updateTicketInputSchema.parse({ repoPath, ticketId: "T-001", status: "done" }))
    ).rejects.toMatchObject({ code: ERROR_CODES.TEST_GATE_FAILED });

    await expect(
      handleUpdateTicket(updateTicketInputSchema.parse({ repoPath, ticketId: "T-002", status: "in_progress" }))
    ).rejects.toMatchObject({ code: ERROR_CODES.TEST_GATE_FAILED });

    await mkdir(path.join(repoPath, "tests"), { recursive: true });
    await writeFile(path.join(repoPath, "tests", "baseline.test.js"), "test('ok', () => {});\n");

    const updated = await handleUpdateTicket(
      updateTicketInputSchema.parse({
        repoPath,
        ticketId: "T-001",
        status: "done",
        note: "Baseline characterization test added"
      })
    );
    expect(updated.ticket.status).toBe("done");
    expect(updated.metricDeltas.find((item) => item.metric === "testFiles")).toMatchObject({
      baseline: 0,
      current: 1,
      delta: 1,
      direction: "improved"
    });
    expect(await readFile(path.join(repoPath, ".migratemate", "tasks.md"), "utf8")).toContain("[x] **T-001**");
    expect(await readFile(path.join(repoPath, ".migratemate", "findings.md"), "utf8")).toContain("| Application test files | 0 | 1 | +1 | improved |");

    await writeFile(path.join(repoPath, ".migratemate", "decisions.md"), "# Custom Decisions\n- Keep Node 18 LTS\n");
    await handleGenerateReport(input({ overwrite: true }), { cache });

    expect(await readFile(path.join(repoPath, ".migratemate", "tasks.md"), "utf8")).toContain("[x] **T-001**");
    expect(await readFile(path.join(repoPath, ".migratemate", "decisions.md"), "utf8")).toContain("Keep Node 18 LTS");

    await expect(handleGenerateReport(input({ outputPath: "../outside" }), { cache })).rejects.toMatchObject({
      code: ERROR_CODES.REPORT_PATH_UNSAFE
    });
  });

  it("allows user-requested test gate bypass with force=true and logs it as a user decision", async () => {
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", exampleIndex);
    await handleGenerateReport(input(), { cache });

    await expect(
      handleUpdateTicket(updateTicketInputSchema.parse({ repoPath, ticketId: "T-002", status: "in_progress", force: true }))
    ).rejects.toMatchObject({ code: ERROR_CODES.TEST_GATE_FAILED });

    const bypassed = await handleUpdateTicket(
      updateTicketInputSchema.parse({
        repoPath,
        ticketId: "T-002",
        status: "in_progress",
        force: true,
        note: "Proceed without baseline tests for emergency security fix"
      })
    );
    expect(bypassed.testGateBypassed).toMatchObject({
      decidedBy: "user",
      ticketId: "T-002",
      reason: "Proceed without baseline tests for emergency security fix"
    });
    expect(await readFile(path.join(repoPath, ".migratemate", "decisions.md"), "utf8")).toContain(
      "User decision: bypass test-first gate (T-002)"
    );
    expect(await readFile(path.join(repoPath, ".migratemate", "tasks.md"), "utf8")).toContain(
      "User Decision:"
    );

    const nextTicket = await handleUpdateTicket(
      updateTicketInputSchema.parse({ repoPath, ticketId: "T-003", status: "in_progress" })
    );
    expect(nextTicket.ticket.status).toBe("in_progress");
  });
});
