import type { NormalizerRule } from "./normalizers.js";

export const ORACLE_CAVEAT =
  "Golden masters encode CURRENT behavior including defects; they are not a correctness specification. Oracles do not satisfy the T-001 test gate in this release.";

export const ORACLE_SECRET_WARNING =
  "Captured output may contain secrets or PII. Review artifacts before sharing and never auto-commit captures.";

export const ENV_ALLOWLIST = ["NODE_ENV", "LANG", "LC_ALL", "TZ"] as const;

export const DEFAULT_TIMEOUT_MS = 30_000;
export const MAX_TIMEOUT_MS = 300_000;
export const DEFAULT_MAX_OUTPUT_BYTES = 1_048_576; // 1 MiB per stream
export const MAX_PREVIEW_CHARS = 500;

export interface OracleGitState {
  sha: string | null;
  dirty: boolean;
}

export interface OracleStabilityResult {
  runs: number;
  stable: boolean;
  differingRegions: Array<{
    run: number;
    stream: "stdout" | "stderr" | "exitCode";
    detail: string;
  }>;
}

export interface OracleManifest {
  schemaVersion: "1";
  id: string;
  command: string[];
  cwd: string;
  normalizers: NormalizerRule[];
  timeoutMs: number;
  maxOutputBytes: number;
  stabilityRuns: number;
  envAllowlist: Record<string, string>;
  git: OracleGitState;
  capturedAt: string;
  serverVersion: string;
  exitCode: number | null;
  timedOut: boolean;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  stdoutBytes: number;
  stderrBytes: number;
  normalizationRemovedFraction: {
    stdout: number;
    stderr: number;
  };
  stability: OracleStabilityResult;
  warnings: string[];
  caveat: string;
  artifacts: {
    stdout: string;
    stderr: string;
    exitCode: string;
  };
}

export type EquivalenceVerdict = "equivalent" | "divergent" | "inconclusive";

export interface StreamDiffSummary {
  match: boolean;
  firstDiffLine?: number;
  expectedPreview?: string;
  actualPreview?: string;
  lineCountDelta: number;
}

export interface CommandRunResult {
  exitCode: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
  stdoutBytes: number;
  stderrBytes: number;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  timedOut: boolean;
  durationMs: number;
}
