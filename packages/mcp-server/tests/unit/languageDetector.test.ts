import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectLanguages } from "../../src/analyzers/javascript/languageDetector.js";
import { readPackageJson } from "../../src/analyzers/javascript/packageJsonAnalyzer.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-lang-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("detectLanguages", () => {
  it("detects JavaScript from a package.json-only repository", async () => {
    const repo = path.join(fixturesDir, "node12-express-no-tests");
    const packageJson = await readPackageJson(repo);
    await expect(detectLanguages(repo, packageJson)).resolves.toEqual(["javascript"]);
  });

  it("detects TypeScript from tsconfig.json and dependencies", async () => {
    const repo = path.join(fixturesDir, "typescript-nextjs");
    const packageJson = await readPackageJson(repo);
    await expect(detectLanguages(repo, packageJson)).resolves.toEqual(["javascript", "typescript"]);
  });

  it("detects TypeScript from .ts files without tsconfig or dependency", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "ts-files-"));
    await writeFile(path.join(repo, "index.ts"), "export const x = 1;\n");
    await writeFile(path.join(repo, "package.json"), '{"name":"only-ts","version":"1.0.0"}');
    const packageJson = await readPackageJson(repo);
    await expect(detectLanguages(repo, packageJson)).resolves.toEqual(["javascript", "typescript"]);
  });

  it("detects TypeScript from a devDependency", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "ts-dep-"));
    await writeFile(
      path.join(repo, "package.json"),
      '{"name":"ts-dep","version":"1.0.0","devDependencies":{"typescript":"5.0.0"}}'
    );
    const packageJson = await readPackageJson(repo);
    await expect(detectLanguages(repo, packageJson)).resolves.toEqual(["javascript", "typescript"]);
  });

  it("detects JavaScript from .js files when package.json is missing", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "js-files-"));
    await writeFile(path.join(repo, "index.js"), "module.exports = {};\n");
    const packageJson = {
      scripts: {},
      dependencies: {},
      devDependencies: {},
      peerDependencies: {},
      optionalDependencies: {},
      engines: {}
    };
    await expect(detectLanguages(repo, packageJson)).resolves.toEqual(["javascript"]);
  });
});
