import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readPackageJson } from "../../src/analyzers/javascript/packageJsonAnalyzer.js";
import { ERROR_CODES } from "../../src/utils/errors.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-pkg-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("readPackageJson", () => {
  it("reads the Node 12/Express fixture and fills missing optional fields", async () => {
    const data = await readPackageJson(path.join(fixturesDir, "node12-express-no-tests"));
    expect(data).toEqual({
      name: "legacy-api",
      version: "1.0.0",
      private: true,
      scripts: { start: "node index.js" },
      dependencies: { express: "4.16.0", request: "2.88.2" },
      devDependencies: {},
      peerDependencies: {},
      optionalDependencies: {},
      engines: { node: "12.x" }
    });
  });

  it("reads devDependencies from the React/Jest fixture", async () => {
    const data = await readPackageJson(path.join(fixturesDir, "node14-react-jest"));
    expect(data.engines.node).toBe("14.x");
    expect(data.dependencies.react).toBe("17.0.2");
    expect(data.devDependencies.jest).toBe("27.5.1");
  });

  it("throws PACKAGE_JSON_NOT_FOUND when package.json is missing", async () => {
    const dir = await mkdtemp(path.join(tempRoot, "no-pkg-"));
    await expect(readPackageJson(dir)).rejects.toMatchObject({ code: ERROR_CODES.PACKAGE_JSON_NOT_FOUND });
  });

  it("throws PACKAGE_JSON_INVALID for invalid JSON and non-object JSON", async () => {
    const dir = await mkdtemp(path.join(tempRoot, "bad-pkg-"));
    await writeFile(path.join(dir, "package.json"), "{bad");
    await expect(readPackageJson(dir)).rejects.toMatchObject({ code: ERROR_CODES.PACKAGE_JSON_INVALID });

    await writeFile(path.join(dir, "package.json"), "[]");
    await expect(readPackageJson(dir)).rejects.toMatchObject({ code: ERROR_CODES.PACKAGE_JSON_INVALID });
  });

  it("throws INVALID_REPO_PATH for a missing repository", async () => {
    await expect(readPackageJson(path.join(tempRoot, "missing-repo"))).rejects.toMatchObject({
      code: ERROR_CODES.INVALID_REPO_PATH
    });
  });
});
