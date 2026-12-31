import crypto from "node:crypto";
import path from "node:path";
import { applyNormalizers, MAX_NORMALIZATION_REMOVAL_FRACTION } from "../oracles/normalizers.js";
import {
  defaultProcessRunner,
  getOracleDir,
  previewText,
  resolveOracleCwd,
  summarizeStreamDiff,
  type ProcessRunner
} from "../oracles/oracleRunner.js";
import {
  ORACLE_CAVEAT,
  ORACLE_SECRET_WARNING,
  type EquivalenceVerdict,
  type OracleManifest,
  type StreamDiffSummary
} from "../oracles/oracleTypes.js";
import { ensureDir, exists, readFile, writeFile } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import type { VerifyEquivalenceInput } from "./schemas.js";

export interface VerifyEquivalenceDeps {
  runner?: ProcessRunner;
}

export interface VerifyConsentOutput {
  status: "consent_required";
  message: string;
  summary: {
    oracleId: string;
    repoPath: string;
    command: string[];
    cwd: string;
  };
  caveat: string;
}

export interface VerifyCompletedOutput {
  status: "verified";
  verdict: EquivalenceVerdict;
  oracleId: string;
  reasons: string[];
  expectedExitCode: number | null;
  actualExitCode: number | null;
  stdoutDiff?: StreamDiffSummary;
  stderrDiff?: StreamDiffSummary;
  actualStdoutPreview?: string;
  actualStderrPreview?: string;
  reportPath?: string;
  warnings: string[];
  caveat: string;
}

export type VerifyEquivalenceOutput = VerifyConsentOutput | VerifyCompletedOutput;

const CONSENT_MESSAGE =
  "No command was executed and no files were written. Show this summary to the user. Tell the user that MigrateMate will execute this candidate command directly (no shell) inside the repository and compare it against the frozen golden-master oracle. Call verify_equivalence again with confirmed: true only after the user agrees.";

function isValidManifest(value: unknown): value is OracleManifest {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    obj.schemaVersion === "1" &&
    typeof obj.id === "string" &&
    Array.isArray(obj.normalizers) &&
    typeof obj.timeoutMs === "number" &&
    typeof obj.maxOutputBytes === "number" &&
    typeof obj.artifacts === "object" &&
    obj.artifacts !== null &&
    typeof obj.stability === "object" &&
    obj.stability !== null
  );
}

/**
 * Re-runs a candidate implementation and compares stdout, stderr, and exit code
 * against a frozen golden-master oracle using ONLY the manifest's recorded
 * normalizers. Returns a three-state verdict: equivalent | divergent | inconclusive.
 */
export async function handleVerifyEquivalence(
  input: VerifyEquivalenceInput,
  deps: VerifyEquivalenceDeps = {}
): Promise<VerifyEquivalenceOutput> {
  const repoPath = await resolveRepoPath(input.repoPath);
  const cwd = resolveOracleCwd(repoPath, input.cwd);
  const oracleDir = getOracleDir(repoPath, input.oracleId);

  if (!input.confirmed) {
    return {
      status: "consent_required",
      message: CONSENT_MESSAGE,
      summary: {
        oracleId: input.oracleId,
        repoPath,
        command: input.command,
        cwd
      },
      caveat: ORACLE_CAVEAT
    };
  }

  const manifestPath = path.join(oracleDir, "manifest.json");
  if (!(await exists(manifestPath))) {
    return {
      status: "verified",
      verdict: "inconclusive",
      oracleId: input.oracleId,
      reasons: [`Oracle manifest not found at ${manifestPath}.`],
      expectedExitCode: null,
      actualExitCode: null,
      warnings: [ORACLE_SECRET_WARNING],
      caveat: ORACLE_CAVEAT
    };
  }

  let manifest: OracleManifest;
  try {
    const parsed: unknown = JSON.parse(await readFile(manifestPath));
    if (!isValidManifest(parsed)) {
      throw new Error("manifest schema validation failed");
    }
    manifest = parsed;
  } catch (error) {
    return {
      status: "verified",
      verdict: "inconclusive",
      oracleId: input.oracleId,
      reasons: [`Oracle manifest is corrupt or unreadable: ${error instanceof Error ? error.message : "unknown error"}`],
      expectedExitCode: null,
      actualExitCode: null,
      warnings: [ORACLE_SECRET_WARNING],
      caveat: ORACLE_CAVEAT
    };
  }

  const stdoutArtifact = path.join(oracleDir, manifest.artifacts.stdout);
  const stderrArtifact = path.join(oracleDir, manifest.artifacts.stderr);
  if (!(await exists(stdoutArtifact)) || !(await exists(stderrArtifact))) {
    return {
      status: "verified",
      verdict: "inconclusive",
      oracleId: input.oracleId,
      reasons: ["Oracle stdout or stderr artifact file is missing."],
      expectedExitCode: manifest.exitCode,
      actualExitCode: null,
      warnings: [ORACLE_SECRET_WARNING],
      caveat: ORACLE_CAVEAT
    };
  }

  const expectedStdoutRaw = await readFile(stdoutArtifact);
  const expectedStderrRaw = await readFile(stderrArtifact);

  const runner = deps.runner ?? defaultProcessRunner;
  const candidate = await runner({
    command: input.command,
    cwd,
    timeoutMs: manifest.timeoutMs,
    maxOutputBytes: manifest.maxOutputBytes
  });

  const expectedStdoutNorm = applyNormalizers(expectedStdoutRaw, manifest.normalizers, repoPath);
  const expectedStderrNorm = applyNormalizers(expectedStderrRaw, manifest.normalizers, repoPath);
  const actualStdoutNorm = applyNormalizers(candidate.stdout, manifest.normalizers, repoPath);
  const actualStderrNorm = applyNormalizers(candidate.stderr, manifest.normalizers, repoPath);

  const inconclusiveReasons: string[] = [];
  if (!manifest.stability.stable) {
    inconclusiveReasons.push("Oracle was marked unstable at capture time.");
  }
  if (manifest.exitCode === 0 && expectedStdoutRaw.length === 0 && expectedStderrRaw.length === 0) {
    inconclusiveReasons.push("Capture is empty on both stdout and stderr with exit code 0.");
  }
  if (manifest.exitCode !== 0 && candidate.exitCode !== 0) {
    inconclusiveReasons.push(
      `Both capture (exitCode=${String(manifest.exitCode)}) and candidate (exitCode=${String(candidate.exitCode)}) exited non-zero.`
    );
  }
  if (manifest.timedOut || candidate.timedOut) {
    inconclusiveReasons.push("Execution timed out on capture or candidate side.");
  }
  if (
    manifest.stdoutTruncated ||
    manifest.stderrTruncated ||
    candidate.stdoutTruncated ||
    candidate.stderrTruncated
  ) {
    inconclusiveReasons.push("Output was truncated on capture or candidate side.");
  }
  const removalExceedsLimit =
    expectedStdoutNorm.removedFraction > MAX_NORMALIZATION_REMOVAL_FRACTION ||
    expectedStderrNorm.removedFraction > MAX_NORMALIZATION_REMOVAL_FRACTION ||
    actualStdoutNorm.removedFraction > MAX_NORMALIZATION_REMOVAL_FRACTION ||
    actualStderrNorm.removedFraction > MAX_NORMALIZATION_REMOVAL_FRACTION;
  if (removalExceedsLimit) {
    inconclusiveReasons.push(
      `Normalization removed more than ${Math.round(MAX_NORMALIZATION_REMOVAL_FRACTION * 100)}% of stream content.`
    );
  }

  const stdoutDiff = summarizeStreamDiff(expectedStdoutNorm.text, actualStdoutNorm.text);
  const stderrDiff = summarizeStreamDiff(expectedStderrNorm.text, actualStderrNorm.text);
  const exitMatches = manifest.exitCode === candidate.exitCode;

  let verdict: EquivalenceVerdict;
  let reasons: string[];
  if (inconclusiveReasons.length > 0) {
    verdict = "inconclusive";
    reasons = inconclusiveReasons;
  } else if (exitMatches && stdoutDiff.match && stderrDiff.match) {
    verdict = "equivalent";
    reasons = ["Normalized stdout, normalized stderr, and exit code match the frozen oracle."];
  } else {
    verdict = "divergent";
    reasons = [];
    if (!exitMatches) {
      reasons.push(`Exit code mismatch: expected ${String(manifest.exitCode)}, got ${String(candidate.exitCode)}.`);
    }
    if (!stdoutDiff.match) {
      reasons.push(`stdout diverges at line ${stdoutDiff.firstDiffLine}.`);
    }
    if (!stderrDiff.match) {
      reasons.push(`stderr diverges at line ${stderrDiff.firstDiffLine}.`);
    }
  }

  const warnings: string[] = [ORACLE_SECRET_WARNING, ...manifest.warnings.filter((w) => w !== ORACLE_SECRET_WARNING)];
  const verifyDir = path.join(oracleDir, "verifications");
  await ensureDir(verifyDir);
  const nonce = crypto.randomBytes(4).toString("hex");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = path.join(verifyDir, `${stamp}-${nonce}.json`);

  const output: VerifyCompletedOutput = {
    status: "verified",
    verdict,
    oracleId: input.oracleId,
    reasons,
    expectedExitCode: manifest.exitCode,
    actualExitCode: candidate.exitCode,
    stdoutDiff,
    stderrDiff,
    actualStdoutPreview: previewText(candidate.stdout),
    actualStderrPreview: previewText(candidate.stderr),
    reportPath,
    warnings,
    caveat: ORACLE_CAVEAT
  };

  await writeFile(reportPath, JSON.stringify({ ...output, command: input.command }, null, 2) + "\n");
  return output;
}
