import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ERROR_CODES, MigrateMateError, isMigrateMateError, toToolError } from "../../src/utils/errors.js";
import { ensureDir, exists, glob, readFile, readJson, writeFile as writeTextFile, writeJson } from "../../src/utils/fs.js";
import { parseJson, stringifyJson } from "../../src/utils/json.js";
import { info, warn } from "../../src/utils/logger.js";
import {
  getCacheRoot,
  isPathSafe,
  normalizePath,
  resolveCachePath,
  resolveOutputPath,
  resolveRepoPath
} from "../../src/utils/paths.js";
import { findFilesWithPattern, searchInFiles } from "../../src/utils/textSearch.js";
import { parseMajorVersion } from "../../src/utils/version.js";

let tempRoot: string;
let repoDir: string;
let cacheDir: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-utils-"));
  repoDir = path.join(tempRoot, "repo");
  cacheDir = path.join(tempRoot, "cache");
  await mkdir(repoDir, { recursive: true });
  await mkdir(cacheDir, { recursive: true });
  process.env.MIGRATEMATE_CACHE_DIR = cacheDir;
});

afterEach(() => {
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

describe("paths", () => {
  it("normalizes absolute paths", () => {
    expect(normalizePath("/a/b/../c")).toBe(path.resolve("/a/c"));
  });

  it("resolves an existing repository directory", async () => {
    await expect(resolveRepoPath(repoDir)).resolves.toBe(path.resolve(repoDir));
  });

  it("rejects a missing repository path", async () => {
    await expect(resolveRepoPath(path.join(repoDir, "missing"))).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_REPO_PATH
    });
  });

  it("rejects a file as repository path", async () => {
    const file = path.join(repoDir, "file.txt");
    await writeTextFile(file, "x");
    await expect(resolveRepoPath(file)).rejects.toMatchObject({ code: ERROR_CODES.INVALID_REPO_PATH });
  });

  it("checks path containment", () => {
    expect(isPathSafe("/repo/.migratemate/report.md", "/repo")).toBe(true);
    expect(isPathSafe("/repository/report.md", "/repo")).toBe(false);
    expect(isPathSafe("/repo/../other/report.md", "/repo")).toBe(false);
  });

  it("resolves cache paths inside the cache root", () => {
    expect(getCacheRoot()).toBe(path.resolve(cacheDir));
    expect(resolveCachePath("recipes", "javascript", "index.json")).toBe(
      path.join(path.resolve(cacheDir), "recipes", "javascript", "index.json")
    );
  });

  it("rejects cache path traversal", () => {
    expect(() => resolveCachePath("../escape.json")).toThrow(MigrateMateError);
    expect(() => resolveCachePath("recipes", "..", "..", "escape.json")).toThrow(MigrateMateError);
    expect(() => resolveCachePath("/tmp/escape.json")).toThrow(MigrateMateError);
  });

  it("resolves output paths inside the repository", () => {
    expect(resolveOutputPath(repoDir, ".migratemate/report.md")).toBe(
      path.join(path.resolve(repoDir), ".migratemate", "report.md")
    );
  });

  it("rejects output paths outside the repository or equal to the root", () => {
    expect(() => resolveOutputPath(repoDir, "../outside.md")).toThrow(MigrateMateError);
    expect(() => resolveOutputPath(repoDir, ".")).toThrow(MigrateMateError);
    expect(() => resolveOutputPath(repoDir, "/tmp/outside.md")).toThrow(MigrateMateError);
  });

  it("rejects symlink escapes in cache and output paths", async () => {
    const outsideDir = path.join(tempRoot, "outside-symlink-target");
    await mkdir(outsideDir, { recursive: true });
    const cacheLink = path.join(cacheDir, "linked-recipes");
    const outputLink = path.join(repoDir, ".migratemate");
    await symlink(outsideDir, cacheLink);
    await symlink(outsideDir, outputLink);
    try {
      expect(() => resolveCachePath("linked-recipes", "javascript", "index.json")).toThrow(MigrateMateError);
      expect(() => resolveOutputPath(repoDir, ".migratemate/report.md")).toThrow(MigrateMateError);
    } finally {
      await rm(cacheLink, { force: true });
      await rm(outputLink, { force: true });
    }
  });
});

describe("json", () => {
  it("parses valid JSON", () => {
    expect(parseJson<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
  });

  it("throws a typed error for invalid JSON", () => {
    expect(() => parseJson("{bad", { code: ERROR_CODES.PACKAGE_JSON_INVALID })).toThrow(
      expect.objectContaining({ code: ERROR_CODES.PACKAGE_JSON_INVALID })
    );
  });

  it("throws a typed error for circular values", () => {
    const value: Record<string, unknown> = {};
    value.self = value;
    expect(() => stringifyJson(value)).toThrow(MigrateMateError);
  });
});

describe("errors", () => {
  it("builds a structured tool error from a MigrateMateError", () => {
    const error = new MigrateMateError(ERROR_CODES.RECIPE_NOT_FOUND, "Recipe missing.", { id: "x" });
    expect(isMigrateMateError(error)).toBe(true);
    expect(error.toJSON()).toEqual({
      code: "RECIPE_NOT_FOUND",
      message: "Recipe missing.",
      details: { id: "x" }
    });
    const result = toToolError(error);
    expect(result.isError).toBe(true);
    expect(result.structuredContent.error.code).toBe("RECIPE_NOT_FOUND");
    expect(result.structuredContent.error.details).toEqual({ id: "x" });
  });

  it("wraps unknown errors as INTERNAL_ERROR", () => {
    const result = toToolError(new Error("boom"));
    expect(result.structuredContent.error).toEqual({ code: "INTERNAL_ERROR", message: "boom" });
  });
});

describe("fs and text search", () => {
  it("writes and reads JSON and creates directories", async () => {
    const file = path.join(tempRoot, "nested", "data.json");
    await writeJson(file, { ok: true });
    await expect(exists(file)).resolves.toBe(true);
    await expect(readJson<{ ok: boolean }>(file)).resolves.toEqual({ ok: true });
    await expect(readFile(file)).resolves.toContain('"ok": true');
  });

  it("globs files and ignores node_modules", async () => {
    const scanDir = path.join(tempRoot, "scan");
    await ensureDir(path.join(scanDir, ".github", "workflows"));
    await ensureDir(path.join(scanDir, "node_modules", "pkg"));
    await writeFile(path.join(scanDir, ".github", "workflows", "ci.yml"), "node-version: 18\n");
    await writeFile(path.join(scanDir, "node_modules", "pkg", "bad.yml"), "node-version: 12\n");
    const files = await glob(".github/workflows/*.{yml,yaml}", { cwd: scanDir });
    expect(files).toEqual([path.join(path.resolve(scanDir), ".github", "workflows", "ci.yml")]);
  });

  it("searches file content and finds matching files", async () => {
    const searchDir = path.join(tempRoot, "search");
    await ensureDir(searchDir);
    const a = path.join(searchDir, "a.js");
    const b = path.join(searchDir, "b.js");
    await writeTextFile(a, "const x = require('request');\nnode:12\n");
    await writeTextFile(b, "const y = 1;\n");
    const matches = await searchInFiles([a, b], /require\('request'\)/);
    expect(matches).toHaveLength(1);
    expect(matches[0]).toMatchObject({ file: a, line: 1 });
    await expect(findFilesWithPattern(searchDir, "require('request')")).resolves.toEqual([a]);
  });
});

describe("logger", () => {
  it("filters messages by MIGRATEMATE_LOG_LEVEL", () => {
    const previous = process.env.MIGRATEMATE_LOG_LEVEL;
    process.env.MIGRATEMATE_LOG_LEVEL = "warn";
    const writeSpy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    info("hidden message");
    warn("visible message");
    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(writeSpy.mock.calls[0]?.[0]).toContain("visible message");
    if (previous === undefined) {
      delete process.env.MIGRATEMATE_LOG_LEVEL;
    } else {
      process.env.MIGRATEMATE_LOG_LEVEL = previous;
    }
  });
});

describe("version", () => {
  it("parses major version numbers from ranges and prefixes", () => {
    expect(parseMajorVersion("^18.2.0")).toBe(18);
    expect(parseMajorVersion("v1.7.0")).toBe(1);
    expect(parseMajorVersion("==3.2")).toBe(3);
    expect(parseMajorVersion("*")).toBeUndefined();
    expect(parseMajorVersion(undefined)).toBeUndefined();
  });
});
