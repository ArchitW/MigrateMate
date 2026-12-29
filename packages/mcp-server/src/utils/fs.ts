import { mkdir, readFile as fsReadFile, readdir, stat, writeFile as fsWriteFile } from "node:fs/promises";
import path from "node:path";
import { minimatch } from "minimatch";
import { parseJson, stringifyJson, type ParseJsonOptions } from "./json.js";

const DEFAULT_GLOB_IGNORE = ["node_modules", "**/node_modules/**", ".git", "**/.git/**"];

export interface GlobOptions {
  /** Directory used as the root for the pattern. */
  cwd: string;
  /** Glob patterns to skip, relative to cwd. Defaults to node_modules and .git. */
  ignore?: string[];
  /** Maximum directory depth to walk. Unlimited when omitted. */
  maxDepth?: number;
}

/**
 * Reads a UTF-8 text file.
 */
export async function readFile(filePath: string): Promise<string> {
  return fsReadFile(filePath, "utf8");
}

/**
 * Writes a UTF-8 text file. Parent directories must exist; call ensureDir first.
 */
export async function writeFile(filePath: string, content: string): Promise<void> {
  await fsWriteFile(filePath, content, "utf8");
}

/**
 * Creates a directory and its parents when they do not exist.
 */
export async function ensureDir(dirPath: string): Promise<void> {
  await mkdir(dirPath, { recursive: true });
}

/**
 * Returns true when the path exists.
 */
export async function exists(targetPath: string): Promise<boolean> {
  try {
    await stat(targetPath);
    return true;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") {
      return false;
    }
    throw error;
  }
}

/**
 * Walks the directory tree under options.cwd and returns absolute paths that
 * match the minimatch pattern. Dotfiles are included.
 */
export async function glob(pattern: string, options: GlobOptions): Promise<string[]> {
  const cwd = path.resolve(options.cwd);
  const ignore = options.ignore ?? DEFAULT_GLOB_IGNORE;
  const maxDepth = options.maxDepth;
  const matches: string[] = [];

  async function walk(currentDir: string, relativeDir: string, depth: number): Promise<void> {
    const entries = await readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const relativePath = relativeDir ? `${relativeDir}/${entry.name}` : entry.name;
      const absolutePath = path.join(currentDir, entry.name);
      const normalizedRelative = relativePath.split(path.sep).join("/");
      if (ignore.some((patternToIgnore) => minimatch(normalizedRelative, patternToIgnore, { dot: true }))) {
        continue;
      }
      if (entry.isDirectory()) {
        if (maxDepth === undefined || depth + 1 < maxDepth) {
          await walk(absolutePath, normalizedRelative, depth + 1);
        }
      } else if ((maxDepth === undefined || depth < maxDepth) && minimatch(normalizedRelative, pattern, { dot: true })) {
        matches.push(absolutePath);
      }
    }
  }

  await walk(cwd, "", 0);
  return matches.sort();
}

/**
 * Reads and parses a JSON file.
 */
export async function readJson<T = unknown>(filePath: string, options: ParseJsonOptions = {}): Promise<T> {
  const text = await readFile(filePath);
  return parseJson<T>(text, {
    message: options.message ?? `Invalid JSON in ${filePath}`,
    code: options.code,
    details: options.details
  });
}

/**
 * Serializes a value as pretty JSON with a trailing newline and writes it to disk.
 */
export async function writeJson(filePath: string, value: unknown): Promise<void> {
  await ensureDir(path.dirname(filePath));
  await writeFile(filePath, `${stringifyJson(value)}\n`);
}
