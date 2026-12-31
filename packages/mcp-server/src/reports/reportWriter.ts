import path from "node:path";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { ensureDir, exists, writeFile } from "../utils/fs.js";
import { isPathSafe, normalizePath, resolveOutputPath } from "../utils/paths.js";

export type ReportFileType =
  | "report"
  | "migration-plan"
  | "findings"
  | "known-issues"
  | "tasks"
  | "tickets"
  | "decisions"
  | "system-map"
  | "state"
  | "recipes"
  | "port-map"
  | "contracts";

export interface ReportFileInput {
  /** Path relative to the report output directory. */
  path: string;
  content: string;
  type: ReportFileType;
}

export interface WrittenReportFile {
  path: string;
  type: ReportFileType;
}

/**
 * Resolves and validates that outputPath stays safely inside <repoPath>/.migratemate.
 */
export function assertMigrateMateOutput(repoPath: string, outputPath: string): string {
  const repoRoot = normalizePath(repoPath);
  const migrateMateRoot = path.join(repoRoot, ".migratemate");
  const resolvedOutput = resolveOutputPath(repoRoot, outputPath);
  if (!isPathSafe(resolvedOutput, migrateMateRoot)) {
    throw new MigrateMateError(
      ERROR_CODES.REPORT_PATH_UNSAFE,
      "Reports can only be written under <repoPath>/.migratemate.",
      { repoPath, outputPath }
    );
  }
  return resolvedOutput;
}

/**
 * Resolves a relative file inside an already-validated output directory.
 */
export function resolveReportFile(outputDir: string, file: Pick<ReportFileInput, "path">): string {
  if (typeof file.path !== "string" || file.path.trim().length === 0 || path.isAbsolute(file.path)) {
    throw new MigrateMateError(ERROR_CODES.REPORT_PATH_UNSAFE, "Report file path must be relative.", {
      filePath: file.path
    });
  }
  const hasParentSegment = file.path.split(/[\\/]/).includes("..");
  const target = path.resolve(outputDir, file.path);
  if (hasParentSegment || !isPathSafe(target, outputDir) || target === outputDir) {
    throw new MigrateMateError(ERROR_CODES.REPORT_PATH_UNSAFE, "Report file path must stay inside the output directory.", {
      filePath: file.path,
      outputDir
    });
  }
  return target;
}

/**
 * Writes report files under <repoPath>/.migratemate only. Blocks traversal,
 * checks all target files before writing, and respects the overwrite flag.
 */
export async function writeReportFiles(
  repoPath: string,
  outputPath: string,
  files: ReportFileInput[],
  overwrite = false
): Promise<WrittenReportFile[]> {
  const outputDir = assertMigrateMateOutput(repoPath, outputPath);
  const targets = files.map((file) => ({ file, targetPath: resolveReportFile(outputDir, file) }));

  if (!overwrite) {
    for (const target of targets) {
      if (await exists(target.targetPath)) {
        throw new MigrateMateError(
          ERROR_CODES.REPORT_FILE_EXISTS,
          `Report file already exists: ${target.targetPath}. Use overwrite=true to replace it.`,
          { path: target.targetPath, type: target.file.type }
        );
      }
    }
  }

  try {
    await ensureDir(outputDir);
    const written: WrittenReportFile[] = [];
    for (const target of targets) {
      await ensureDir(path.dirname(target.targetPath));
      await writeFile(target.targetPath, target.file.content);
      written.push({ path: target.targetPath, type: target.file.type });
    }
    return written;
  } catch (error) {
    if (error instanceof MigrateMateError) {
      throw error;
    }
    throw new MigrateMateError(
      ERROR_CODES.REPORT_WRITE_FAILED,
      `Failed to write report files under ${outputDir}: ${error instanceof Error ? error.message : "unknown error"}`,
      { repoPath, outputPath }
    );
  }
}
