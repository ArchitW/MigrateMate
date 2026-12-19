import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readPackageJson } from "../../src/analyzers/javascript/packageJsonAnalyzer.js";
import { detectRuntime } from "../../src/analyzers/javascript/runtimeDetector.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-runtime-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("detectRuntime", () => {
  it("detects engines.node and Dockerfile node image", async () => {
    const repo = path.join(fixturesDir, "node12-express-no-tests");
    const packageJson = await readPackageJson(repo);
    const runtime = await detectRuntime(repo, packageJson);
    expect(runtime.node).toBe("12.x");
    expect(runtime.sources).toEqual(["package.json engines.node", "Dockerfile"]);
  });

  it("collects .nvmrc, Dockerfile, and workflow versions in order", async () => {
    const repo = path.join(tempRoot, "orders-app");
    await mkdir(path.join(repo, ".github", "workflows"), { recursive: true });
    await writeFile(path.join(repo, ".nvmrc"), "v18\n");
    await writeFile(
      path.join(repo, "Dockerfile"),
      "FROM node:16-alpine AS build\nFROM node:20 AS runtime\n"
    );
    await writeFile(
      path.join(repo, ".github", "workflows", "ci.yml"),
      "jobs:\n  test:\n    strategy:\n      matrix:\n        node-version:\n          - 18\n          - 20\n"
    );
    const packageJson = await readPackageJson(path.join(fixturesDir, "deprecated-request-package"));
    const runtime = await detectRuntime(repo, { ...packageJson, engines: {} });
    expect(runtime.node).toBe("18");
    expect(runtime.sources).toEqual([".nvmrc", "Dockerfile", "GitHub Actions workflows"]);
  });

  it("parses inline node-version arrays and single values", async () => {
    const repo = path.join(tempRoot, "inline-app");
    await mkdir(path.join(repo, ".github", "workflows"), { recursive: true });
    await writeFile(
      path.join(repo, ".github", "workflows", "ci.yml"),
      "matrix:\n  node-version: [18, 20]\nother:\n  node-version: 22\n"
    );
    const packageJson = await readPackageJson(path.join(fixturesDir, "deprecated-request-package"));
    const runtime = await detectRuntime(repo, { ...packageJson, engines: {} });
    expect(runtime.node).toBe("18");
    expect(runtime.sources).toEqual(["GitHub Actions workflows"]);
  });

  it("returns no node version when nothing is found", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "empty-"));
    const runtime = await detectRuntime(repo, {
      scripts: {},
      dependencies: {},
      devDependencies: {},
      peerDependencies: {},
      optionalDependencies: {},
      engines: {}
    });
    expect(runtime.node).toBeUndefined();
    expect(runtime.sources).toEqual([]);
  });
});
