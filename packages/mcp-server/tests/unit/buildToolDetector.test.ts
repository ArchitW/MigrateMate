import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectBuildTools } from "../../src/analyzers/javascript/buildToolDetector.js";
import { readPackageJson } from "../../src/analyzers/javascript/packageJsonAnalyzer.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-build-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("detectBuildTools", () => {
  it("detects TypeScript from dependencies", async () => {
    const repo = path.join(fixturesDir, "typescript-nextjs");
    const packageJson = await readPackageJson(repo);
    await expect(detectBuildTools(packageJson, repo)).resolves.toEqual(["typescript"]);
  });

  it("returns an empty array for a repository without build tools", async () => {
    const repo = path.join(fixturesDir, "node12-express-no-tests");
    const packageJson = await readPackageJson(repo);
    await expect(detectBuildTools(packageJson, repo)).resolves.toEqual([]);
  });

  it("detects tools from dependencies and config files", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "tools-"));
    await writeFile(path.join(repo, "vite.config.ts"), "export default {};\n");
    await writeFile(path.join(repo, "tsup.config.ts"), "export default {};\n");
    const packageJson = {
      scripts: {},
      dependencies: {},
      devDependencies: { "@babel/core": "7.0.0", webpack: "5.0.0", esbuild: "0.20.0" },
      peerDependencies: {},
      optionalDependencies: {},
      engines: {}
    };
    await expect(detectBuildTools(packageJson, repo)).resolves.toEqual([
      "webpack",
      "vite",
      "babel",
      "esbuild",
      "tsup"
    ]);
  });
});
