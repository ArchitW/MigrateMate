import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { handleCaptureGoldenMaster } from "../../src/tools/captureGoldenMaster.js";
import { handleGenerateReport } from "../../src/tools/generateReport.js";
import {
  captureGoldenMasterInputSchema,
  generateReportInputSchema,
  verifyEquivalenceInputSchema
} from "../../src/tools/schemas.js";
import { handleVerifyEquivalence } from "../../src/tools/verifyEquivalence.js";
import { ERROR_CODES } from "../../src/utils/errors.js";

let tempRoot: string;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;

async function snapshotTree(root: string): Promise<string[]> {
  const results: string[] = [];
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(root, full).split(path.sep).join("/");
      results.push(entry.isDirectory() ? `${rel}/` : rel);
      if (entry.isDirectory()) {
        await walk(full);
      }
    }
  }
  await walk(root);
  return results.sort();
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-oracles-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("equivalence oracle tools (capture_golden_master + verify_equivalence)", () => {
  it("executes nothing and writes nothing when confirmed:false", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "consent-"));
    await writeFile(path.join(repo, "app.txt"), "unchanged\n");
    const spy = vi.fn();

    const cap = await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "demo",
        command: [process.execPath, "-e", "console.log('hi')"],
        confirmed: false
      }),
      { runner: spy }
    );
    expect(cap.status).toBe("consent_required");
    expect(spy).not.toHaveBeenCalled();

    const ver = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "demo",
        command: [process.execPath, "-e", "console.log('hi')"],
        confirmed: false
      }),
      { runner: spy }
    );
    expect(ver.status).toBe("consent_required");
    expect(spy).not.toHaveBeenCalled();
    expect(await snapshotTree(repo)).toEqual(["app.txt"]);
  });

  it("passes shell metacharacters literally (no shell) and rejects cwd traversal", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "noshell-"));
    const marker = path.join(repo, "pwned.txt");
    const res = await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "metachar",
        command: [process.execPath, "-e", "console.log(process.argv[1])", `hello; touch ${marker}`],
        confirmed: true
      }),
      { readGitState: async () => ({ sha: "abc123", dirty: false }) }
    );
    expect(res.status).toBe("captured");
    if (res.status === "captured") {
      expect(res.stdoutPreview).toContain(`hello; touch ${marker}`);
      expect(await readdir(repo)).not.toContain("pwned.txt");
    }

    await expect(
      handleCaptureGoldenMaster(
        captureGoldenMasterInputSchema.parse({
          repoPath: repo,
          id: "escape",
          command: [process.execPath, "-e", "console.log('x')"],
          cwd: "../outside",
          confirmed: true
        })
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_PATH_UNSAFE });
  });

  it("verifies equivalent, divergent, timestamp-normalized equivalent, and both-failing inconclusive", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "verdicts-"));
    const gitClean = async () => ({ sha: "deadbeef", dirty: false });

    // Capture basic greeting
    const cap = await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "greet",
        command: [process.execPath, "-e", "console.log('hello\\nworld')"],
        confirmed: true
      }),
      { readGitState: gitClean, env: { NODE_ENV: "test", SECRET_KEY: "must-not-leak" } }
    );
    expect(cap.status).toBe("captured");
    if (resIsCaptured(cap)) {
      expect(cap.manifest.envAllowlist).toEqual({ NODE_ENV: "test" });
      expect(cap.manifest.caveat).toContain("CURRENT behavior including defects");
      expect(cap.manifest.caveat).toContain("do not satisfy the T-001");
    }

    // (a) identical → equivalent
    const eq = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "greet",
        command: [process.execPath, "-e", "console.log('hello\\nworld')"],
        confirmed: true
      })
    );
    expect(eq.status === "verified" && eq.verdict).toBe("equivalent");

    // (b) subtly different → divergent with diff
    const div = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "greet",
        command: [process.execPath, "-e", "console.log('hello\\nwarld')"],
        confirmed: true
      })
    );
    expect(div.status).toBe("verified");
    if (div.status === "verified") {
      expect(div.verdict).toBe("divergent");
      expect(div.stdoutDiff?.firstDiffLine).toBe(2);
      expect(div.stdoutDiff?.expectedPreview).toBe("world");
      expect(div.stdoutDiff?.actualPreview).toBe("warld");
    }

    // (c) timestamp-only difference with DECLARED normalizer → equivalent
    await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "stamped",
        command: [process.execPath, "-e", "console.log('ok 2026-01-01T00:00:00Z')"],
        normalizers: [{ kind: "iso-timestamp" }],
        confirmed: true
      }),
      { readGitState: gitClean }
    );
    const stamped = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "stamped",
        command: [process.execPath, "-e", "console.log('ok 2026-12-31T12:34:56.789Z')"],
        confirmed: true
      })
    );
    expect(stamped.status === "verified" && stamped.verdict).toBe("equivalent");

    // Reject caller attempts to pass normalizers to verify_equivalence
    expect(
      verifyEquivalenceInputSchema.safeParse({
        repoPath: repo,
        oracleId: "stamped",
        command: [process.execPath, "-e", "console.log('ok')"],
        normalizers: [],
        confirmed: true
      }).success
    ).toBe(false);

    // (d) both failing → inconclusive even with identical exit code
    const failCap = await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "failing",
        command: [process.execPath, "-e", "console.error('boom'); process.exit(2)"],
        confirmed: true
      }),
      { readGitState: gitClean }
    );
    expect(failCap.status === "captured" && failCap.warnings.some((w) => w.includes("blesses a failing command"))).toBe(true);
    const bothFail = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "failing",
        command: [process.execPath, "-e", "console.error('boom'); process.exit(2)"],
        confirmed: true
      })
    );
    expect(bothFail.status === "verified" && bothFail.verdict).toBe("inconclusive");
  });

  it("handles timeout, output truncation, empty capture, unstable oracle, high normalization removal, and missing/corrupt manifests", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "inconclusive-"));
    const gitDirty = async () => ({ sha: "1234", dirty: true });

    // Timeout
    const timed = await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "slow",
        command: [process.execPath, "-e", "setTimeout(() => console.log('late'), 5000)"],
        timeoutMs: 150,
        confirmed: true
      }),
      { readGitState: gitDirty }
    );
    expect(timed.status === "captured" && timed.timedOut).toBe(true);
    expect(timed.status === "captured" && timed.warnings.some((w) => w.includes("not reproducible from a commit"))).toBe(true);
    const timedVer = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "slow",
        command: [process.execPath, "-e", "console.log('fast')"],
        confirmed: true
      })
    );
    expect(timedVer.status === "verified" && timedVer.verdict).toBe("inconclusive");

    // Truncation
    const trunc = await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "big",
        command: [process.execPath, "-e", "console.log('A'.repeat(200))"],
        maxOutputBytes: 64,
        confirmed: true
      }),
      { readGitState: async () => ({ sha: "1", dirty: false }) }
    );
    expect(trunc.status === "captured" && trunc.stdoutTruncated).toBe(true);
    const truncVer = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "big",
        command: [process.execPath, "-e", "console.log('A'.repeat(200))"],
        confirmed: true
      })
    );
    expect(truncVer.status === "verified" && truncVer.verdict).toBe("inconclusive");

    // Empty capture with exit 0
    await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "empty",
        command: [process.execPath, "-e", "process.exit(0)"],
        confirmed: true
      }),
      { readGitState: async () => ({ sha: "1", dirty: false }) }
    );
    const emptyVer = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "empty",
        command: [process.execPath, "-e", "process.exit(0)"],
        confirmed: true
      })
    );
    expect(emptyVer.status === "verified" && emptyVer.verdict).toBe("inconclusive");

    // Unstable oracle across stabilityRuns=2
    let count = 0;
    const unstable = await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "flaky",
        command: ["mock"],
        stabilityRuns: 2,
        confirmed: true
      }),
      {
        readGitState: async () => ({ sha: "1", dirty: false }),
        runner: async () => {
          count += 1;
          return {
            exitCode: 0,
            signal: null,
            stdout: `run-${count}\n`,
            stderr: "",
            stdoutBytes: 6,
            stderrBytes: 0,
            stdoutTruncated: false,
            stderrTruncated: false,
            timedOut: false,
            durationMs: 1
          };
        }
      }
    );
    expect(unstable.status === "captured" && unstable.stability.stable).toBe(false);
    const unstableVer = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "flaky",
        command: ["mock"],
        confirmed: true
      }),
      {
        runner: async () => ({
          exitCode: 0,
          signal: null,
          stdout: "run-1\n",
          stderr: "",
          stdoutBytes: 6,
          stderrBytes: 0,
          stdoutTruncated: false,
          stderrTruncated: false,
          timedOut: false,
          durationMs: 1
        })
      }
    );
    expect(unstableVer.status === "verified" && unstableVer.verdict).toBe("inconclusive");

    // Normalization removing > 50% content → inconclusive
    await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "over-norm",
        command: [process.execPath, "-e", "console.log('PREFIX_' + 'x'.repeat(100))"],
        normalizers: [{ kind: "regex", pattern: "x+", replacement: "" }],
        confirmed: true
      }),
      { readGitState: async () => ({ sha: "1", dirty: false }) }
    );
    const overNormVer = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "over-norm",
        command: [process.execPath, "-e", "console.log('PREFIX_' + 'x'.repeat(100))"],
        confirmed: true
      })
    );
    expect(overNormVer.status === "verified" && overNormVer.verdict).toBe("inconclusive");

    // Missing manifest → inconclusive
    const missingVer = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "does-not-exist",
        command: [process.execPath, "-e", "console.log('x')"],
        confirmed: true
      })
    );
    expect(missingVer.status === "verified" && missingVer.verdict).toBe("inconclusive");

    // Corrupt manifest → inconclusive
    const corruptPath = path.join(repo, ".migratemate", "oracles", "empty", "manifest.json");
    await writeFile(corruptPath, "{ not json");
    const corruptVer = await handleVerifyEquivalence(
      verifyEquivalenceInputSchema.parse({
        repoPath: repo,
        oracleId: "empty",
        command: [process.execPath, "-e", "console.log('x')"],
        confirmed: true
      })
    );
    expect(corruptVer.status === "verified" && corruptVer.verdict).toBe("inconclusive");
  });

  it("refuses overwrite=false, logs overwrite=true in decisions.md, stays inside .migratemate/, and survives generate_report(overwrite=true)", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "sandbox-"));
    await writeFile(path.join(repo, "main.c"), "int main(void) { return 0; }\n");
    const before = await snapshotTree(repo);

    await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "stable-out",
        command: [process.execPath, "-e", "console.log('v1')"],
        confirmed: true
      }),
      { readGitState: async () => ({ sha: "1", dirty: false }) }
    );

    await expect(
      handleCaptureGoldenMaster(
        captureGoldenMasterInputSchema.parse({
          repoPath: repo,
          id: "stable-out",
          command: [process.execPath, "-e", "console.log('v2')"],
          overwrite: false,
          confirmed: true
        })
      )
    ).rejects.toMatchObject({ code: ERROR_CODES.REPORT_FILE_EXISTS });

    await handleCaptureGoldenMaster(
      captureGoldenMasterInputSchema.parse({
        repoPath: repo,
        id: "stable-out",
        command: [process.execPath, "-e", "console.log('v2')"],
        overwrite: true,
        confirmed: true
      }),
      { readGitState: async () => ({ sha: "1", dirty: false }) }
    );

    const after = await snapshotTree(repo);
    const added = after.filter((entry) => !before.includes(entry));
    expect(added.every((entry) => entry.startsWith(".migratemate/"))).toBe(true);
    const decisions = await readFile(path.join(repo, ".migratemate", "decisions.md"), "utf8");
    expect(decisions).toContain("Oracle overwrite (`stable-out`)");

    // generate_report(overwrite=true) must preserve existing oracles!
    await handleGenerateReport(generateReportInputSchema.parse({ repoPath: repo, overwrite: true }));
    const manifestAfterReport = await readFile(
      path.join(repo, ".migratemate", "oracles", "stable-out", "manifest.json"),
      "utf8"
    );
    expect(JSON.parse(manifestAfterReport).id).toBe("stable-out");
  });
});

function resIsCaptured(res: Awaited<ReturnType<typeof handleCaptureGoldenMaster>>): res is Extract<typeof res, { status: "captured" }> {
  return res.status === "captured";
}
