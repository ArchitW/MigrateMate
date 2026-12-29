import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ERROR_CODES } from "../../src/utils/errors.js";
import { writeReportFiles } from "../../src/reports/reportWriter.js";

let repoPath: string;

beforeEach(async () => {
  repoPath = await mkdtemp(path.join(os.tmpdir(), "migratemate-writer-"));
});

afterEach(async () => {
  await rm(repoPath, { recursive: true, force: true });
});

describe("writeReportFiles", () => {
  it("writes files under .migratemate and returns absolute paths", async () => {
    const written = await writeReportFiles(repoPath, ".migratemate", [
      { path: "report.md", content: "# Report\n", type: "report" },
      { path: "nested/extra.md", content: "Extra\n", type: "recipes" }
    ]);
    expect(written).toEqual([
      { path: path.join(repoPath, ".migratemate", "report.md"), type: "report" },
      { path: path.join(repoPath, ".migratemate", "nested", "extra.md"), type: "recipes" }
    ]);
    expect(await readFile(written[0]!.path, "utf8")).toBe("# Report\n");
  });

  it("fails with REPORT_FILE_EXISTS when a file exists and overwrite is false", async () => {
    const reportPath = path.join(repoPath, ".migratemate", "report.md");
    await writeReportFiles(repoPath, ".migratemate", [{ path: "report.md", content: "old", type: "report" }]);
    await expect(
      writeReportFiles(repoPath, ".migratemate", [
        { path: "known-issues.md", content: "new", type: "known-issues" },
        { path: "report.md", content: "new", type: "report" }
      ])
    ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_FILE_EXISTS });
    expect(await readFile(reportPath, "utf8")).toBe("old");
    await expect(readFile(path.join(repoPath, ".migratemate", "known-issues.md"), "utf8")).rejects.toThrow();
  });

  it("writes files when overwrite is true", async () => {
    await writeReportFiles(repoPath, ".migratemate", [{ path: "report.md", content: "old", type: "report" }]);
    await writeReportFiles(
      repoPath,
      ".migratemate",
      [{ path: "report.md", content: "new", type: "report" }],
      true
    );
    expect(await readFile(path.join(repoPath, ".migratemate", "report.md"), "utf8")).toBe("new");
  });

  it("rejects output paths outside .migratemate and traversal file names", async () => {
    await expect(
      writeReportFiles(repoPath, "../outside", [{ path: "a.md", content: "x", type: "report" }])
    ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_PATH_UNSAFE });
    await expect(
      writeReportFiles(repoPath, "src", [{ path: "a.md", content: "x", type: "report" }])
    ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_PATH_UNSAFE });
    await expect(
      writeReportFiles(repoPath, ".migratemate", [{ path: "../evil.md", content: "x", type: "report" }])
    ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_PATH_UNSAFE });
    const outsideDir = await mkdtemp(path.join(os.tmpdir(), "migratemate-outside-"));
    try {
      await symlink(outsideDir, path.join(repoPath, ".migratemate"));
      await expect(
        writeReportFiles(repoPath, ".migratemate", [{ path: "evil.md", content: "x", type: "report" }])
      ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_PATH_UNSAFE });
    } finally {
      await rm(outsideDir, { recursive: true, force: true });
    }
    await writeFile(path.join(repoPath, "package.json"), "{}");
  });
});
