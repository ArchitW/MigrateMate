import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectCi } from "../../src/analyzers/javascript/ciDetector.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-ci-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("detectCi", () => {
  it("returns not detected when no workflows exist", async () => {
    await expect(detectCi(path.join(fixturesDir, "node12-express-no-tests"))).resolves.toEqual({
      detected: false,
      providers: [],
      nodeVersions: []
    });
  });

  it("detects GitHub Actions and extracts node versions", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "ci-"));
    await mkdir(path.join(repo, ".github", "workflows"), { recursive: true });
    await writeFile(
      path.join(repo, ".github", "workflows", "ci.yml"),
      "matrix:\n  node-version: [18, 20]\n"
    );
    await writeFile(
      path.join(repo, ".github", "workflows", "release.yaml"),
      "jobs:\n  build:\n    steps:\n      - uses: actions/setup-node@v4\n        with:\n          node-version: 22\n"
    );
    await expect(detectCi(repo)).resolves.toEqual({
      detected: true,
      providers: ["github-actions"],
      nodeVersions: ["18", "20", "22"]
    });
  });

  it("treats an empty workflows directory as not detected", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "empty-ci-"));
    await mkdir(path.join(repo, ".github", "workflows"), { recursive: true });
    await expect(detectCi(repo)).resolves.toMatchObject({ detected: false, providers: [] });
  });
});
