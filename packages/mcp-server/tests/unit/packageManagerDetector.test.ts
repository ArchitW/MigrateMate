import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectPackageManager, detectPackageManagerInfo } from "../../src/analyzers/javascript/packageManagerDetector.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-pm-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

async function makeRepo(name: string, files: string[]): Promise<string> {
  const dir = path.join(tempRoot, name);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const file of files) {
    await writeFile(path.join(dir, file), "");
  }
  return dir;
}

describe("package manager detection", () => {
  it("returns unknown when no lockfile exists", async () => {
    await expect(detectPackageManager(path.join(fixturesDir, "node12-express-no-tests"))).resolves.toBe("unknown");
  });

  it("detects each lockfile type", async () => {
    await expect(detectPackageManager(await makeRepo("pnpm-repo", ["pnpm-lock.yaml"]))).resolves.toBe("pnpm");
    await expect(detectPackageManager(await makeRepo("yarn-repo", ["yarn.lock"]))).resolves.toBe("yarn");
    await expect(detectPackageManager(await makeRepo("npm-repo", ["package-lock.json"]))).resolves.toBe("npm");
    await expect(detectPackageManager(await makeRepo("bun-repo", ["bun.lockb"]))).resolves.toBe("bun");
    await expect(detectPackageManager(await makeRepo("bun-lock-repo", ["bun.lock"]))).resolves.toBe("bun");
  });

  it("picks the primary manager and reports multiple lockfiles", async () => {
    const fixture = path.join(fixturesDir, "multiple-lockfiles");
    const info = await detectPackageManagerInfo(fixture);
    expect(info.packageManager).toBe("yarn");
    expect(info.multipleLockfiles).toBe(true);
    expect(info.lockfiles).toEqual(["yarn.lock", "package-lock.json"]);

    const all = await makeRepo("all-lockfiles", ["pnpm-lock.yaml", "yarn.lock", "package-lock.json", "bun.lock"]);
    const allInfo = await detectPackageManagerInfo(all);
    expect(allInfo.packageManager).toBe("pnpm");
    expect(allInfo.multipleLockfiles).toBe(true);
  });
});
