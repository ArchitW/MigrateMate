import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { detectFrameworks } from "../../src/analyzers/javascript/frameworkDetector.js";
import { readPackageJson } from "../../src/analyzers/javascript/packageJsonAnalyzer.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));

describe("detectFrameworks", () => {
  it("detects express", async () => {
    const packageJson = await readPackageJson(path.join(fixturesDir, "node12-express-no-tests"));
    expect(detectFrameworks(packageJson)).toEqual(["express"]);
  });

  it("detects react", async () => {
    const packageJson = await readPackageJson(path.join(fixturesDir, "node14-react-jest"));
    expect(detectFrameworks(packageJson)).toEqual(["react"]);
  });

  it("detects multiple frameworks", async () => {
    const packageJson = await readPackageJson(path.join(fixturesDir, "typescript-nextjs"));
    expect(detectFrameworks(packageJson)).toEqual(["react", "nextjs"]);
  });

  it("returns an empty array when no framework is present", async () => {
    const packageJson = await readPackageJson(path.join(fixturesDir, "deprecated-request-package"));
    expect(detectFrameworks(packageJson)).toEqual([]);
  });
});
