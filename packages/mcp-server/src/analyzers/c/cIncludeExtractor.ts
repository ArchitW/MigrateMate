import path from "node:path";
import { exists, readFile } from "../../utils/fs.js";
import { parseJson } from "../../utils/json.js";

export type CIncludeForm = "quoted" | "angle" | "macro";
export type CEdgeConfidence = "resolved" | "include-path";

export interface CIncludeDirective {
  form: CIncludeForm;
  target: string;
  line: number;
}

export interface CUnresolvedInclude {
  from: string;
  target: string;
  line: number;
  form: "macro" | "quoted";
  reason: "macro-include" | "not-found";
}

export interface CBuildInfo {
  standards: string[];
  standardSources: string[];
  includeDirs: string[];
  buildFiles: string[];
  compileCommandsPresent: boolean;
  listedSources: string[];
}

function normalizePosix(value: string): string {
  return value.split(path.sep).join("/").replace(/^\.\//, "");
}

function normalizeIncludeDir(raw: string, baseDir = "."): string {
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, "");
  const joined = path.posix.normalize(path.posix.join(baseDir === "." ? "" : baseDir, cleaned));
  return normalizePosix(joined).replace(/\/+$/, "");
}

function normalizeStandard(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Strips C/C++ line comments, block comments, and #if 0 ... #endif dead blocks
 * while keeping line numbering identical (replaced content becomes spaces/newlines).
 */
export function stripCCommentsAndDeadBlocks(content: string): string {
  const lines = content.split(/\r?\n/);
  const out: string[] = [];
  let inBlockComment = false;
  // Stack tracks whether each active #if nesting level is suppressed (true = inside #if 0).
  const ifStack: boolean[] = [];

  for (const rawLine of lines) {
    let cleaned = "";
    let i = 0;
    while (i < rawLine.length) {
      if (inBlockComment) {
        if (rawLine[i] === "*" && rawLine[i + 1] === "/") {
          inBlockComment = false;
          i += 2;
        } else {
          i += 1;
        }
        continue;
      }
      if (rawLine[i] === "/" && rawLine[i + 1] === "*") {
        inBlockComment = true;
        i += 2;
        continue;
      }
      if (rawLine[i] === "/" && rawLine[i + 1] === "/") {
        break;
      }
      cleaned += rawLine[i];
      i += 1;
    }

    const directive = /^\s*#\s*(if|ifdef|ifndef|elif|else|endif)\b(.*)$/.exec(cleaned);
    if (directive) {
      const kind = directive[1];
      const rest = (directive[2] ?? "").trim();
      if (kind === "if") {
        const isZero = /^0(?:\s|$|\)|\()/.test(rest) && /^0$/.test(rest.replace(/[()]/g, "").trim());
        const parentSuppressed = ifStack.some(Boolean);
        ifStack.push(parentSuppressed || isZero);
        out.push("");
        continue;
      }
      if (kind === "ifdef" || kind === "ifndef") {
        ifStack.push(ifStack.some(Boolean));
        out.push(cleaned);
        continue;
      }
      if (kind === "else" || kind === "elif") {
        if (ifStack.length > 0) {
          const parentSuppressed = ifStack.slice(0, -1).some(Boolean);
          const current = ifStack[ifStack.length - 1];
          // Flip suppression when leaving an #if 0 branch if parent is active.
          ifStack[ifStack.length - 1] = parentSuppressed ? true : kind === "else" ? !current : false;
        }
        out.push("");
        continue;
      }
      if (kind === "endif") {
        if (ifStack.length > 0) {
          ifStack.pop();
        }
        out.push("");
        continue;
      }
    }

    out.push(ifStack.some(Boolean) ? "" : cleaned);
  }

  return out.join("\n");
}

/**
 * Returns true when a C header uses `#pragma once` or an `#ifndef` + `#define` include guard.
 */
export function hasIncludeGuard(content: string): boolean {
  const stripped = stripCCommentsAndDeadBlocks(content);
  if (/^\s*#\s*pragma\s+once\b/m.test(stripped)) {
    return true;
  }
  const ifndefMatch = /^\s*#\s*ifndef\s+([A-Za-z_][A-Za-z0-9_]*)\b/m.exec(stripped);
  if (!ifndefMatch?.[1]) {
    return false;
  }
  const macro = ifndefMatch[1];
  const defineRegex = new RegExp(`^\\s*#\\s*define\\s+${macro}\\b`, "m");
  return defineRegex.test(stripped);
}

/**
 * Returns true when a C translation unit defines a `main` entrypoint function.
 */
export function hasMainFunction(content: string): boolean {
  const stripped = stripCCommentsAndDeadBlocks(content);
  return /\b(?:int|void)\s+main\s*\(/.test(stripped);
}

/**
 * Extracts active `#include` directives from C/H source text with 1-indexed line numbers,
 * skipping comments and `#if 0` blocks.
 */
export function extractCIncludes(content: string): CIncludeDirective[] {
  const stripped = stripCCommentsAndDeadBlocks(content);
  const lines = stripped.split("\n");
  const directives: CIncludeDirective[] = [];

  for (let idx = 0; idx < lines.length; idx += 1) {
    const lineText = lines[idx] ?? "";
    const match = /^\s*#\s*include\s+(.+?)\s*$/.exec(lineText);
    if (!match?.[1]) {
      continue;
    }
    const raw = match[1].trim();
    const quoted = /^"([^"]+)"/.exec(raw);
    if (quoted?.[1]) {
      directives.push({ form: "quoted", target: quoted[1].trim(), line: idx + 1 });
      continue;
    }
    const angle = /^<([^>]+)>/.exec(raw);
    if (angle?.[1]) {
      directives.push({ form: "angle", target: angle[1].trim(), line: idx + 1 });
      continue;
    }
    directives.push({ form: "macro", target: raw, line: idx + 1 });
  }

  return directives;
}

/**
 * Returns true for extension-less headers (such as `<iostream>` or `<vector>`)
 * which are always treated as C++ system headers.
 */
export function isCppStdlibHeader(target: string): boolean {
  const base = path.posix.basename(target);
  return !base.includes(".");
}

export type CIncludeResolution =
  | { status: "resolved"; target: string; confidence: CEdgeConfidence }
  | { status: "system" }
  | { status: "unresolved"; reason: "macro-include" | "not-found" };

/**
 * Resolves a single C `#include` relative to the including file first, then project
 * include directories. System angle-bracket headers are excluded from the internal graph.
 */
export function resolveCInclude(
  fromRel: string,
  directive: CIncludeDirective,
  knownFiles: Set<string>,
  includeDirs: readonly string[]
): CIncludeResolution {
  if (directive.form === "macro") {
    return { status: "unresolved", reason: "macro-include" };
  }

  if (directive.form === "angle") {
    if (isCppStdlibHeader(directive.target)) {
      return { status: "system" };
    }
    for (const dir of includeDirs) {
      const candidate = normalizePosix(path.posix.normalize(path.posix.join(dir, directive.target)));
      if (knownFiles.has(candidate) && candidate !== fromRel) {
        return { status: "resolved", target: candidate, confidence: "include-path" };
      }
    }
    return { status: "system" };
  }

  // Quoted include: check relative to including file first.
  const fromDir = path.posix.dirname(fromRel);
  const relCandidate = normalizePosix(path.posix.normalize(path.posix.join(fromDir === "." ? "" : fromDir, directive.target)));
  if (knownFiles.has(relCandidate) && relCandidate !== fromRel) {
    return { status: "resolved", target: relCandidate, confidence: "resolved" };
  }

  for (const dir of includeDirs) {
    const candidate = normalizePosix(path.posix.normalize(path.posix.join(dir, directive.target)));
    if (knownFiles.has(candidate) && candidate !== fromRel) {
      return { status: "resolved", target: candidate, confidence: "include-path" };
    }
  }

  return { status: "unresolved", reason: "not-found" };
}

function collectStdFlags(text: string): string[] {
  const result: string[] = [];
  for (const match of text.matchAll(/-std=([A-Za-z0-9+]+)/g)) {
    if (match[1]) {
      result.push(normalizeStandard(match[1]));
    }
  }
  return result;
}

function collectIncludeFlags(text: string, baseDir = "."): string[] {
  const result: string[] = [];
  for (const match of text.matchAll(/(?:^|\s)-I\s*("[^"]+"|'[^']+'|[^\s\\]+)/g)) {
    if (match[1]) {
      result.push(normalizeIncludeDir(match[1], baseDir));
    }
  }
  return result;
}

function collectCSourcesFromText(text: string, baseDir = "."): string[] {
  const result: string[] = [];
  for (const match of text.matchAll(/([A-Za-z0-9_./-]+\.c)\b/g)) {
    if (match[1]) {
      result.push(normalizePosix(path.posix.normalize(path.posix.join(baseDir === "." ? "" : baseDir, match[1]))));
    }
  }
  return result;
}

function addUnique(target: string[], value: string): void {
  if (value.length > 0 && !target.includes(value)) {
    target.push(value);
  }
}

/**
 * Parses Makefile, CMakeLists.txt, meson.build, configure.ac, and compile_commands.json
 * statically (no compiler or make invoked) to determine listed C sources, include dirs,
 * and C language standard flags. `compile_commands.json` takes precedence when present.
 */
export async function detectCBuildInfo(repoPath: string): Promise<CBuildInfo> {
  const buildFiles: string[] = [];
  const authoritativeStandards: string[] = [];
  const fallbackStandards: string[] = [];
  const standardSources: string[] = [];
  const authoritativeIncludeDirs: string[] = [];
  const fallbackIncludeDirs: string[] = [];
  const listedSources = new Set<string>();
  let compileCommandsPresent = false;

  const ccPath = path.join(repoPath, "compile_commands.json");
  if (await exists(ccPath)) {
    compileCommandsPresent = true;
    buildFiles.push("compile_commands.json");
    try {
      const entries = parseJson<Array<{ file?: string; directory?: string; command?: string; arguments?: string[] }>>(
        await readFile(ccPath)
      );
      if (Array.isArray(entries)) {
        for (const entry of entries) {
          if (typeof entry.file === "string") {
            const rel = path.isAbsolute(entry.file)
              ? normalizePosix(path.relative(repoPath, entry.file))
              : normalizePosix(entry.file);
            if (!rel.startsWith("..")) {
              listedSources.add(rel);
            }
          }
          const cmd =
            typeof entry.command === "string"
              ? entry.command
              : Array.isArray(entry.arguments)
                ? entry.arguments.join(" ")
                : "";
          const baseDir =
            typeof entry.directory === "string" && path.isAbsolute(entry.directory)
              ? normalizePosix(path.relative(repoPath, entry.directory))
              : ".";
          const safeBase = baseDir.startsWith("..") ? "." : baseDir;
          for (const std of collectStdFlags(cmd)) {
            addUnique(authoritativeStandards, std);
            addUnique(standardSources, "compile_commands.json");
          }
          for (const incDir of collectIncludeFlags(cmd, safeBase)) {
            addUnique(authoritativeIncludeDirs, incDir);
          }
        }
      }
    } catch {
      // Malformed compile_commands.json must not crash analysis; fall through to other build files.
    }
  }

  for (const makeName of ["Makefile", "makefile", "GNUmakefile"]) {
    const makePath = path.join(repoPath, makeName);
    if (!(await exists(makePath))) {
      continue;
    }
    buildFiles.push(makeName);
    const content = await readFile(makePath);
    for (const std of collectStdFlags(content)) {
      addUnique(fallbackStandards, std);
      if (!compileCommandsPresent || authoritativeStandards.length === 0) {
        addUnique(standardSources, makeName);
      }
    }
    for (const incDir of collectIncludeFlags(content)) {
      addUnique(fallbackIncludeDirs, incDir);
    }
    for (const src of collectCSourcesFromText(content)) {
      listedSources.add(src);
    }
  }

  const cmakePath = path.join(repoPath, "CMakeLists.txt");
  if (await exists(cmakePath)) {
    buildFiles.push("CMakeLists.txt");
    const content = await readFile(cmakePath);
    for (const match of content.matchAll(/\bset\s*\(\s*CMAKE_C_STANDARD\s+(\d+)\s*/gi)) {
      if (match[1]) {
        addUnique(fallbackStandards, `c${match[1]}`);
        if (!compileCommandsPresent || authoritativeStandards.length === 0) {
          addUnique(standardSources, "CMakeLists.txt");
        }
      }
    }
    for (const std of collectStdFlags(content)) {
      addUnique(fallbackStandards, std);
      if (!compileCommandsPresent || authoritativeStandards.length === 0) {
        addUnique(standardSources, "CMakeLists.txt");
      }
    }
    for (const block of content.matchAll(/\b(?:add_executable|add_library|target_sources)\s*\(([^)]+)\)/gi)) {
      for (const src of collectCSourcesFromText(block[1] ?? "")) {
        listedSources.add(src);
      }
    }
    for (const block of content.matchAll(/\b(?:target_include_directories|include_directories)\s*\(([^)]+)\)/gi)) {
      const tokens = (block[1] ?? "").split(/\s+/);
      for (const token of tokens) {
        if (
          token.length === 0 ||
          /^(PUBLIC|PRIVATE|INTERFACE|BEFORE|AFTER|SYSTEM)$/i.test(token) ||
          token.startsWith("$")
        ) {
          continue;
        }
        // Skip first target-name token in target_include_directories when it has no slash and isn't "include".
        if (/^target_include_directories/i.test(block[0]) && token === tokens[0]) {
          continue;
        }
        addUnique(fallbackIncludeDirs, normalizeIncludeDir(token));
      }
    }
  }

  const mesonPath = path.join(repoPath, "meson.build");
  if (await exists(mesonPath)) {
    buildFiles.push("meson.build");
    const content = await readFile(mesonPath);
    for (const match of content.matchAll(/(?:['"]c_std\s*=\s*([A-Za-z0-9]+)['"]|\bc_std\s*=\s*['"]([A-Za-z0-9]+)['"])/g)) {
      const stdVal = match[1] ?? match[2];
      if (stdVal) {
        addUnique(fallbackStandards, normalizeStandard(stdVal));
        if (!compileCommandsPresent || authoritativeStandards.length === 0) {
          addUnique(standardSources, "meson.build");
        }
      }
    }
    for (const block of content.matchAll(/\b(?:executable|library|static_library|shared_library)\s*\(([^)]+)\)/gi)) {
      for (const src of collectCSourcesFromText(block[1] ?? "")) {
        listedSources.add(src);
      }
    }
    for (const block of content.matchAll(/\binclude_directories\s*\(([^)]+)\)/gi)) {
      for (const match of (block[1] ?? "").matchAll(/['"]([^'"]+)['"]/g)) {
        if (match[1]) {
          addUnique(fallbackIncludeDirs, normalizeIncludeDir(match[1]));
        }
      }
    }
  }

  if (await exists(path.join(repoPath, "configure.ac"))) {
    buildFiles.push("configure.ac");
  }

  const standards = authoritativeStandards.length > 0 ? authoritativeStandards : fallbackStandards;
  const includeDirs =
    authoritativeIncludeDirs.length > 0
      ? [...authoritativeIncludeDirs, ...fallbackIncludeDirs.filter((d) => !authoritativeIncludeDirs.includes(d))]
      : fallbackIncludeDirs;

  return {
    standards,
    standardSources,
    includeDirs,
    buildFiles,
    compileCommandsPresent,
    listedSources: [...listedSources].sort()
  };
}

/**
 * Pairs C source files with matching header files sharing the same basename stem
 * (same directory or include/<stem>.h).
 */
export function pairCSourceHeaders(sourceFiles: readonly string[]): Array<{ source: string; header: string }> {
  const headersByStem = new Map<string, string[]>();
  for (const file of sourceFiles) {
    if (path.extname(file).toLowerCase() === ".h") {
      const stem = path.basename(file, path.extname(file));
      const existing = headersByStem.get(stem) ?? [];
      existing.push(file);
      headersByStem.set(stem, existing);
    }
  }

  const pairs: Array<{ source: string; header: string }> = [];
  for (const file of sourceFiles) {
    if (path.extname(file).toLowerCase() !== ".c") {
      continue;
    }
    const stem = path.basename(file, path.extname(file));
    const candidates = headersByStem.get(stem);
    if (!candidates || candidates.length === 0) {
      continue;
    }
    const dir = path.posix.dirname(file);
    const sameDir = candidates.find((h) => path.posix.dirname(h) === dir);
    const header = sameDir ?? candidates[0];
    if (header) {
      pairs.push({ source: file, header });
    }
  }
  return pairs;
}
