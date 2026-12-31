import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyNormalizers, validateNormalizerRules, type NormalizerRule } from "../oracles/normalizers.js";
import {
  defaultProcessRunner,
  getOracleDir,
  pickAllowlistedEnv,
  previewText,
  readOracleGitState,
  resolveOracleCwd,
  summarizeStreamDiff,
  type ProcessRunner
} from "../oracles/oracleRunner.js";
import {
  ORACLE_CAVEAT,
  ORACLE_SECRET_WARNING,
  type OracleManifest,
  type OracleStabilityResult
} from "../oracles/oracleTypes.js";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { ensureDir, exists, readFile, writeFile } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import type { CaptureGoldenMasterInput } from "./schemas.js";

const OWN_PACKAGE_JSON_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../package.json");

function readServerVersion(): string {
  try {
    const parsed = JSON.parse(readFileSync(OWN_PACKAGE_JSON_PATH, "utf8")) as { version?: string };
    return typeof parsed.version === "string" && parsed.version.length > 0 ? parsed.version : "0.1.0";
  } catch {
    return "0.1.0";
  }
}

export interface CaptureGoldenMasterDeps {
  runner?: ProcessRunner;
  readGitState?: typeof readOracleGitState;
  env?: NodeJS.ProcessEnv;
}

export interface CaptureConsentOutput {
  status: "consent_required";
  message: string;
  summary: {
    id: string;
    repoPath: string;
    command: string[];
    cwd: string;
    normalizers: NormalizerRule[];
    timeoutMs: number;
    maxOutputBytes: number;
    stabilityRuns: number;
    overwrite: boolean;
  };
  caveat: string;
}

export interface CaptureCompletedOutput {
  status: "captured";
  oracleId: string;
  oracleDir: string;
  manifestPath: string;
  exitCode: number | null;
  timedOut: boolean;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  stdoutPreview: string;
  stderrPreview: string;
  stability: OracleStabilityResult;
  warnings: string[];
  caveat: string;
  manifest: OracleManifest;
}

export type CaptureGoldenMasterOutput = CaptureConsentOutput | CaptureCompletedOutput;

const CONSENT_MESSAGE =
  "No command was executed and no files were written. Show this summary to the user. Tell the user that MigrateMate will execute this command directly (no shell) inside the repository and save bounded artifacts under .migratemate/oracles/. Call capture_golden_master again with confirmed: true only after the user agrees.";

async function appendOverwriteDecision(repoPath: string, oracleId: string, command: string[]): Promise<void> {
  const decisionsPath = path.join(repoPath, ".migratemate", "decisions.md");
  await ensureDir(path.dirname(decisionsPath));
  const timestamp = new Date().toISOString();
  const entry =
    `\n- **${timestamp} — Oracle overwrite (\`${oracleId}\`):** Replaced existing golden master via \`overwrite: true\` with command \`${JSON.stringify(command)}\` (user confirmed).\n`;
  if (await exists(decisionsPath)) {
    const existing = await readFile(decisionsPath);
    await writeFile(decisionsPath, existing.trimEnd() + "\n" + entry);
  } else {
    await writeFile(decisionsPath, `# Decisions\n${entry}`);
  }
}

/**
 * Captures stdout, stderr, and exit code from the current implementation into
 * <repoPath>/.migratemate/oracles/<id>/ after explicit confirmed:true consent.
 * Never invokes a shell and never persists full environment variables.
 */
export async function handleCaptureGoldenMaster(
  input: CaptureGoldenMasterInput,
  deps: CaptureGoldenMasterDeps = {}
): Promise<CaptureGoldenMasterOutput> {
  const repoPath = await resolveRepoPath(input.repoPath);
  const cwd = resolveOracleCwd(repoPath, input.cwd);
  const oracleDir = getOracleDir(repoPath, input.id);
  const normalizers = (input.normalizers ?? []) as NormalizerRule[];
  validateNormalizerRules(normalizers);

  const summary = {
    id: input.id,
    repoPath,
    command: input.command,
    cwd,
    normalizers,
    timeoutMs: input.timeoutMs,
    maxOutputBytes: input.maxOutputBytes,
    stabilityRuns: input.stabilityRuns,
    overwrite: input.overwrite
  };

  if (!input.confirmed) {
    return {
      status: "consent_required",
      message: CONSENT_MESSAGE,
      summary,
      caveat: ORACLE_CAVEAT
    };
  }

  const manifestPath = path.join(oracleDir, "manifest.json");
  const alreadyExists = await exists(manifestPath);
  if (alreadyExists && !input.overwrite) {
    throw new MigrateMateError(
      ERROR_CODES.REPORT_FILE_EXISTS,
      `Oracle "${input.id}" already exists at ${manifestPath}. Pass overwrite: true (with confirmed: true) to replace it.`,
      { id: input.id, manifestPath }
    );
  }

  const runner = deps.runner ?? defaultProcessRunner;
  const readGit = deps.readGitState ?? readOracleGitState;
  const git = await readGit(repoPath);

  const firstRun = await runner({
    command: input.command,
    cwd,
    timeoutMs: input.timeoutMs,
    maxOutputBytes: input.maxOutputBytes
  });

  const firstStdoutNorm = applyNormalizers(firstRun.stdout, normalizers, repoPath);
  const firstStderrNorm = applyNormalizers(firstRun.stderr, normalizers, repoPath);

  const differingRegions: OracleStabilityResult["differingRegions"] = [];
  for (let runIdx = 2; runIdx <= input.stabilityRuns; runIdx += 1) {
    const nextRun = await runner({
      command: input.command,
      cwd,
      timeoutMs: input.timeoutMs,
      maxOutputBytes: input.maxOutputBytes
    });
    const nextStdoutNorm = applyNormalizers(nextRun.stdout, normalizers, repoPath);
    const nextStderrNorm = applyNormalizers(nextRun.stderr, normalizers, repoPath);
    if (nextRun.exitCode !== firstRun.exitCode) {
      differingRegions.push({
        run: runIdx,
        stream: "exitCode",
        detail: `Expected exitCode ${String(firstRun.exitCode)}, got ${String(nextRun.exitCode)}`
      });
    }
    const outDiff = summarizeStreamDiff(firstStdoutNorm.text, nextStdoutNorm.text);
    if (!outDiff.match) {
      differingRegions.push({
        run: runIdx,
        stream: "stdout",
        detail: `Diff at line ${outDiff.firstDiffLine}: expected ${outDiff.expectedPreview}, got ${outDiff.actualPreview}`
      });
    }
    const errDiff = summarizeStreamDiff(firstStderrNorm.text, nextStderrNorm.text);
    if (!errDiff.match) {
      differingRegions.push({
        run: runIdx,
        stream: "stderr",
        detail: `Diff at line ${errDiff.firstDiffLine}: expected ${errDiff.expectedPreview}, got ${errDiff.actualPreview}`
      });
    }
  }

  const stability: OracleStabilityResult = {
    runs: input.stabilityRuns,
    stable: differingRegions.length === 0,
    differingRegions
  };

  const warnings: string[] = [ORACLE_SECRET_WARNING];
  if (git.dirty) {
    warnings.push("capture not reproducible from a commit");
  }
  if (firstRun.timedOut) {
    warnings.push(`Command timed out after ${input.timeoutMs}ms; verify_equivalence will return inconclusive.`);
  }
  if (firstRun.stdoutTruncated || firstRun.stderrTruncated) {
    warnings.push("Captured output was truncated at maxOutputBytes; verify_equivalence will return inconclusive.");
  }
  if (firstRun.exitCode !== 0 && firstRun.exitCode !== null) {
    warnings.push(`this oracle blesses a failing command (exitCode=${firstRun.exitCode})`);
  }
  if (firstRun.exitCode === 0 && firstRun.stdout.length === 0 && firstRun.stderr.length === 0) {
    warnings.push("Weak oracle: empty capture on both stdout and stderr with exit code 0; verify_equivalence will return inconclusive.");
  }
  if (!stability.stable) {
    warnings.push(`Unstable oracle across ${input.stabilityRuns} runs; verify_equivalence will return inconclusive.`);
  }

  await ensureDir(oracleDir);
  const stdoutPath = path.join(oracleDir, "stdout.txt");
  const stderrPath = path.join(oracleDir, "stderr.txt");
  const exitCodePath = path.join(oracleDir, "exit-code.txt");

  const manifest: OracleManifest = {
    schemaVersion: "1",
    id: input.id,
    command: input.command,
    cwd: path.relative(repoPath, cwd) || ".",
    normalizers,
    timeoutMs: input.timeoutMs,
    maxOutputBytes: input.maxOutputBytes,
    stabilityRuns: input.stabilityRuns,
    envAllowlist: pickAllowlistedEnv(deps.env),
    git,
    capturedAt: new Date().toISOString(),
    serverVersion: readServerVersion(),
    exitCode: firstRun.exitCode,
    timedOut: firstRun.timedOut,
    stdoutTruncated: firstRun.stdoutTruncated,
    stderrTruncated: firstRun.stderrTruncated,
    stdoutBytes: firstRun.stdoutBytes,
    stderrBytes: firstRun.stderrBytes,
    normalizationRemovedFraction: {
      stdout: Number(firstStdoutNorm.removedFraction.toFixed(4)),
      stderr: Number(firstStderrNorm.removedFraction.toFixed(4))
    },
    stability,
    warnings,
    caveat: ORACLE_CAVEAT,
    artifacts: {
      stdout: "stdout.txt",
      stderr: "stderr.txt",
      exitCode: "exit-code.txt"
    }
  };

  await writeFile(stdoutPath, firstRun.stdout);
  await writeFile(stderrPath, firstRun.stderr);
  await writeFile(exitCodePath, String(firstRun.exitCode ?? "null") + "\n");
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

  if (alreadyExists && input.overwrite) {
    await appendOverwriteDecision(repoPath, input.id, input.command);
  }

  return {
    status: "captured",
    oracleId: input.id,
    oracleDir,
    manifestPath,
    exitCode: firstRun.exitCode,
    timedOut: firstRun.timedOut,
    stdoutTruncated: firstRun.stdoutTruncated,
    stderrTruncated: firstRun.stderrTruncated,
    stdoutPreview: previewText(firstRun.stdout),
    stderrPreview: previewText(firstRun.stderr),
    stability,
    warnings,
    caveat: ORACLE_CAVEAT,
    manifest
  };
}
