import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readPackageJson } from "../../src/analyzers/javascript/packageJsonAnalyzer.js";
import { detectTests } from "../../src/analyzers/javascript/testDetector.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-tests-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

function emptyPackageJson(scripts: Record<string, string> = {}, devDependencies: Record<string, string> = {}) {
  return {
    scripts,
    dependencies: {},
    devDependencies,
    peerDependencies: {},
    optionalDependencies: {},
    engines: {}
  };
}

describe("detectTests", () => {
  it("reports none for a repository with no tests", async () => {
    const repo = path.join(fixturesDir, "node12-express-no-tests");
    const packageJson = await readPackageJson(repo);
    const testing = await detectTests(repo, packageJson);
    expect(testing).toEqual({
      detected: false,
      frameworks: [],
      testScripts: [],
      testFiles: 0,
      coverageDetected: false,
      confidence: "none"
    });
  });

  it("detects the Jest fixture (framework + script, medium confidence)", async () => {
    const repo = path.join(fixturesDir, "node14-react-jest");
    const packageJson = await readPackageJson(repo);
    const testing = await detectTests(repo, packageJson);
    expect(testing.frameworks).toEqual(["jest"]);
    expect(testing.testScripts).toEqual(["test"]);
    expect(testing.testFiles).toBe(0);
    expect(testing.coverageDetected).toBe(true);
    expect(testing.confidence).toBe("medium");
    expect(testing.detected).toBe(true);
  });

  it("reports high confidence with framework, script, and test files", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "high-"));
    await mkdir(path.join(repo, "tests", "unit"), { recursive: true });
    await writeFile(path.join(repo, "tests", "unit", "app.test.ts"), "test();\n");
    const testing = await detectTests(
      repo,
      emptyPackageJson({ "test:unit": "vitest run" }, { vitest: "5.0.0" })
    );
    expect(testing.frameworks).toEqual(["vitest"]);
    expect(testing.testScripts).toEqual(["test:unit"]);
    expect(testing.testFiles).toBe(1);
    expect(testing.confidence).toBe("high");
  });

  it("detects scripts by framework command and coverage by script", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "scripts-"));
    const testing = await detectTests(
      repo,
      emptyPackageJson({ check: "mocha && nyc report", coverage: "echo coverage" })
    );
    expect(testing.testScripts).toEqual(["check"]);
    expect(testing.coverageDetected).toBe(true);
    expect(testing.confidence).toBe("low");
  });

  it("detects test files alone as medium confidence", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "files-"));
    await mkdir(path.join(repo, "__tests__"), { recursive: true });
    await writeFile(path.join(repo, "__tests__", "a.spec.js"), "test();\n");
    const testing = await detectTests(repo, emptyPackageJson());
    expect(testing.testFiles).toBe(1);
    expect(testing.detected).toBe(true);
    expect(testing.confidence).toBe("medium");
  });

  it("limits test file scanning by maxDepth", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "depth-"));
    await mkdir(path.join(repo, "a", "b", "c"), { recursive: true });
    await writeFile(path.join(repo, "a", "b", "c", "deep.test.js"), "test();\n");
    const packageJson = emptyPackageJson();
    expect((await detectTests(repo, packageJson, { maxDepth: 2 })).testFiles).toBe(0);
    expect((await detectTests(repo, packageJson, { maxDepth: 4 })).testFiles).toBe(1);
  });
});
