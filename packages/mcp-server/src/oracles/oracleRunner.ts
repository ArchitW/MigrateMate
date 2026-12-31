import { execFile, spawn } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { isPathSafe, normalizePath } from "../utils/paths.js";
import {
  DEFAULT_MAX_OUTPUT_BYTES,
  DEFAULT_TIMEOUT_MS,
  ENV_ALLOWLIST,
  MAX_PREVIEW_CHARS,
  type CommandRunResult,
  type OracleGitState,
  type StreamDiffSummary
} from "./oracleTypes.js";

const execFileAsync = promisify(execFile);

export type ProcessRunner = (options: {
  command: string[];
  cwd: string;
  timeoutMs: number;
  maxOutputBytes: number;
}) => Promise<CommandRunResult>;

/**
 * Resolves and validates an execution cwd inside repoPath. Rejects traversal
 * and absolute paths outside repoPath.
 */
export function resolveOracleCwd(repoPath: string, cwdInput?: string): string {
  const repoRoot = normalizePath(repoPath);
  if (!cwdInput || cwdInput.trim().length === 0 || cwdInput === ".") {
    return repoRoot;
  }
  const hasParentSegment = cwdInput.split(/[\\/]/).includes("..");
  const resolved = path.isAbsolute(cwdInput) ? path.resolve(cwdInput) : path.resolve(repoRoot, cwdInput);
  if (hasParentSegment || !isPathSafe(resolved, repoRoot)) {
    throw new MigrateMateError(
      ERROR_CODES.REPORT_PATH_UNSAFE,
      `Execution cwd "${cwdInput}" must stay inside repoPath.`,
      { repoPath, cwd: cwdInput }
    );
  }
  return resolved;
}

/**
 * Resolves the sandboxed directory for one oracle inside <repoPath>/.migratemate/oracles/<id>.
 */
export function getOracleDir(repoPath: string, id: string): string {
  const root = path.join(normalizePath(repoPath), ".migratemate", "oracles");
  const target = path.resolve(root, id);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || !isPathSafe(target, root) || target === root) {
    throw new MigrateMateError(
      ERROR_CODES.INVALID_INPUT,
      `Invalid oracle id "${id}". Use lowercase letters, digits, and hyphens.`,
      { id }
    );
  }
  return target;
}

/**
 * Executes a command with NO shell (`shell: false`), strict timeout with
 * process-group kill on POSIX, and per-stream output byte caps.
 */
export const defaultProcessRunner: ProcessRunner = async ({
  command,
  cwd,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxOutputBytes = DEFAULT_MAX_OUTPUT_BYTES
}): Promise<CommandRunResult> => {
  const [executable, ...args] = command;
  if (!executable) {
    throw new MigrateMateError(ERROR_CODES.INVALID_INPUT, "Command argv must not be empty.");
  }

  const startedAt = Date.now();
  return new Promise<CommandRunResult>((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      detached: process.platform !== "win32"
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let stdoutTruncated = false;
    let stderrTruncated = false;
    let timedOut = false;
    let settled = false;

    const killTree = () => {
      try {
        if (child.pid && process.platform !== "win32") {
          process.kill(-child.pid, "SIGKILL");
        } else {
          child.kill("SIGKILL");
        }
      } catch {
        try {
          child.kill("SIGKILL");
        } catch {
          // Process already exited.
        }
      }
    };

    const timer = setTimeout(() => {
      timedOut = true;
      killTree();
    }, timeoutMs);

    child.stdout?.on("data", (chunk: Buffer) => {
      if (stdoutBytes + chunk.length <= maxOutputBytes) {
        stdoutChunks.push(chunk);
        stdoutBytes += chunk.length;
      } else {
        const remaining = Math.max(0, maxOutputBytes - stdoutBytes);
        if (remaining > 0) {
          stdoutChunks.push(chunk.subarray(0, remaining));
          stdoutBytes += remaining;
        }
        stdoutTruncated = true;
      }
    });

    child.stderr?.on("data", (chunk: Buffer) => {
      if (stderrBytes + chunk.length <= maxOutputBytes) {
        stderrChunks.push(chunk);
        stderrBytes += chunk.length;
      } else {
        const remaining = Math.max(0, maxOutputBytes - stderrBytes);
        if (remaining > 0) {
          stderrChunks.push(chunk.subarray(0, remaining));
          stderrBytes += remaining;
        }
        stderrTruncated = true;
      }
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      if (settled) {
        return;
      }
      settled = true;
      reject(
        new MigrateMateError(
          ERROR_CODES.INTERNAL_ERROR,
          `Failed to execute "${executable}": ${error.message}`,
          { executable }
        )
      );
    });

    child.on("close", (code, signal) => {
      clearTimeout(timer);
      if (settled) {
        return;
      }
      settled = true;
      resolve({
        exitCode: code,
        signal,
        stdout: Buffer.concat(stdoutChunks).toString("utf8"),
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
        stdoutBytes,
        stderrBytes,
        stdoutTruncated,
        stderrTruncated,
        timedOut,
        durationMs: Date.now() - startedAt
      });
    });
  });
};

/**
 * Returns only allowlisted environment variables so secrets are never persisted.
 */
export function pickAllowlistedEnv(env: NodeJS.ProcessEnv = process.env): Record<string, string> {
  const result: Record<string, string> = {};
  for (const key of ENV_ALLOWLIST) {
    const value = env[key];
    if (typeof value === "string") {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Reads git HEAD SHA and dirty status without a shell. Returns null SHA outside git.
 */
export async function readOracleGitState(repoPath: string): Promise<OracleGitState> {
  try {
    const { stdout: shaOut } = await execFileAsync("git", ["rev-parse", "HEAD"], {
      cwd: repoPath,
      timeout: 5000,
      windowsHide: true
    });
    const { stdout: statusOut } = await execFileAsync("git", ["status", "--porcelain"], {
      cwd: repoPath,
      timeout: 5000,
      windowsHide: true
    });
    const dirtyLines = statusOut
      .split(/\r?\n/)
      .filter((line) => line.length > 0)
      .map((line) => line.slice(3).trim().replace(/^"(.*)"$/, "$1"))
      .filter((rel) => rel !== ".migratemate" && !rel.startsWith(".migratemate/"));
    return {
      sha: shaOut.trim() || null,
      dirty: dirtyLines.length > 0
    };
  } catch {
    return { sha: null, dirty: false };
  }
}

export function previewText(text: string, limit = MAX_PREVIEW_CHARS): string {
  if (text.length <= limit) {
    return text;
  }
  return `${text.slice(0, limit)}... [truncated preview, ${text.length} chars total]`;
}

/**
 * Computes a bounded line-based diff summary between expected and actual text.
 */
export function summarizeStreamDiff(expected: string, actual: string): StreamDiffSummary {
  if (expected === actual) {
    return { match: true, lineCountDelta: 0 };
  }
  const expLines = expected.split(/\r?\n/);
  const actLines = actual.split(/\r?\n/);
  const maxLen = Math.max(expLines.length, actLines.length);
  let firstDiffLine = 1;
  for (let i = 0; i < maxLen; i += 1) {
    if (expLines[i] !== actLines[i]) {
      firstDiffLine = i + 1;
      break;
    }
  }
  return {
    match: false,
    firstDiffLine,
    expectedPreview: previewText(expLines[firstDiffLine - 1] ?? "<EOF>"),
    actualPreview: previewText(actLines[firstDiffLine - 1] ?? "<EOF>"),
    lineCountDelta: actLines.length - expLines.length
  };
}
