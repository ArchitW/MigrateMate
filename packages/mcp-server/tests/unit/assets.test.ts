import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveAssetPathFromRoots } from "../../src/utils/assets.js";

describe("resolveAssetPathFromRoots", () => {
  let tempRoot: string;

  beforeAll(async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-assets-"));
  });

  afterAll(async () => {
    await rm(tempRoot, { recursive: true, force: true });
  });

  it("prefers package-root bundled assets when present (installed npm layout)", async () => {
    const pkgRoot = path.join(tempRoot, "installed-pkg");
    const repoRoot = path.join(tempRoot, "repo");
    const bundledSchema = path.join(pkgRoot, "bundled", "schemas", "recipe.schema.json");
    const repoSchema = path.join(repoRoot, "schemas", "recipe.schema.json");
    await mkdir(path.dirname(bundledSchema), { recursive: true });
    await mkdir(path.dirname(repoSchema), { recursive: true });
    await writeFile(bundledSchema, "{}");
    await writeFile(repoSchema, "{}");

    expect(resolveAssetPathFromRoots("schemas/recipe.schema.json", pkgRoot, repoRoot)).toBe(bundledSchema);
  });

  it("falls back to repo-root assets when bundled directory is absent", async () => {
    const pkgRoot = path.join(tempRoot, "dev-pkg");
    const repoRoot = path.join(tempRoot, "dev-repo");
    await mkdir(pkgRoot, { recursive: true });
    const expected = path.join(repoRoot, "recipes");

    expect(resolveAssetPathFromRoots("recipes", pkgRoot, repoRoot)).toBe(expected);
  });
});
