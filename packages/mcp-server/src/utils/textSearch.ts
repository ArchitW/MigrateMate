import { glob } from "./fs.js";
import { readFile } from "./fs.js";

export interface TextSearchMatch {
  file: string;
  line: number;
  text: string;
}

export interface FindFilesOptions {
  /** Glob for files to scan, relative to rootDir. Defaults to all files. */
  glob?: string;
  /** Glob patterns to skip. */
  ignore?: string[];
}

function lineMatches(line: string, pattern: string | RegExp): boolean {
  if (typeof pattern === "string") {
    return line.includes(pattern);
  }
  pattern.lastIndex = 0;
  return pattern.test(line);
}

/**
 * Searches the given files for a plain-text string or regular expression.
 * Returns one match per matching line.
 */
export async function searchInFiles(filePaths: string[], pattern: string | RegExp): Promise<TextSearchMatch[]> {
  const matches: TextSearchMatch[] = [];
  for (const file of filePaths) {
    const text = await readFile(file);
    const lines = text.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index] ?? "";
      if (lineMatches(line, pattern)) {
        matches.push({ file, line: index + 1, text: line });
      }
    }
  }
  return matches;
}

/**
 * Finds files under rootDir whose text contains the pattern.
 * Returns absolute file paths.
 */
export async function findFilesWithPattern(
  rootDir: string,
  pattern: string | RegExp,
  options: FindFilesOptions = {}
): Promise<string[]> {
  const candidates = await glob(options.glob ?? "**/*", { cwd: rootDir, ignore: options.ignore });
  const matches = await searchInFiles(candidates, pattern);
  return [...new Set(matches.map((match) => match.file))];
}
