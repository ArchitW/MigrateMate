import path from "node:path";
import { glob, readFile } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import {
  detectCBuildInfo,
  extractCIncludes,
  hasIncludeGuard,
  hasMainFunction,
  pairCSourceHeaders,
  resolveCInclude,
  type CEdgeConfidence,
  type CUnresolvedInclude
} from "./c/cIncludeExtractor.js";
import { isProductionSourceFile, SOURCE_SCAN_IGNORE } from "./scanIgnore.js";

export interface DependencyEdge {
  from: string;
  to: string;
}

export interface SharedHub {
  file: string;
  dependents: number;
  dependencies: number;
}

export interface CycleDetail {
  nodes: string[];
  guarded: boolean;
  severity: "low" | "normal";
}

export interface OrphanDetail {
  file: string;
  confidence: "normal" | "low";
  reason: string;
}

export interface DependencyGraphAnalysis {
  repoPath: string;
  fileCount: number;
  edgeCount: number;
  entrypoints: string[];
  sharedHubs: SharedHub[];
  orphanCandidates: string[];
  cycles: string[][];
  edges: DependencyEdge[];
  edgeDetails?: Array<{ from: string; to: string; confidence: CEdgeConfidence }>;
  unresolved?: CUnresolvedInclude[];
  unresolvedCount?: number;
  cycleDetails?: CycleDetail[];
  orphanDetails?: OrphanDetail[];
  headerSourcePairs?: Array<{ source: string; header: string }>;
  cBuildInfo?: {
    standards: string[];
    standardSources: string[];
    includeDirs: string[];
    buildFiles: string[];
    compileCommandsPresent: boolean;
  };
}

const PHP_INCLUDE_REGEX =
  /\b(?:include|include_once|require|require_once)\s*(?:\(\s*)?(?:__DIR__\s*\.\s*|dirname\s*\(\s*__FILE__\s*\)\s*\.\s*)?["']([^"'\r\n]+)["']/gi;
const JS_IMPORT_REGEX =
  /(?:import\s+(?:[\s\S]*?\s+from\s+)?|require\s*\(\s*)["']([^"'\r\n]+)["']/g;
const PY_IMPORT_REGEX = /^(?:from\s+(\.[A-Za-z0-9_.]*)\s+import|import\s+([A-Za-z0-9_.]+))/gm;
const BACKUP_NAME_HINT = /(?:_+\.php$|_xxxx\.php$|^\d+\.php$|^sz\.php$)/i;

function normalizePosix(value: string): string {
  return value.split(path.sep).join("/").replace(/^\.\//, "");
}

function resolveImportTarget(fromRel: string, rawTarget: string, knownFiles: Set<string>): string | null {
  const cleaned = rawTarget.trim().replace(/^\/+/, "");
  if (cleaned.length === 0 || cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
    return null;
  }
  const fromDir = path.posix.dirname(fromRel);
  const candidates = new Set<string>();

  if (rawTarget.startsWith("./") || rawTarget.startsWith("../")) {
    const joined = path.posix.normalize(path.posix.join(fromDir, rawTarget));
    candidates.add(joined);
  } else {
    candidates.add(path.posix.normalize(path.posix.join(fromDir, cleaned)));
    candidates.add(path.posix.normalize(cleaned));
  }

  for (const base of [...candidates]) {
    const stripped = base.replace(/\.(js|mjs|cjs|jsx)$/, "");
    for (const candidate of [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      `${base}.js`,
      `${base}.jsx`,
      `${base}.php`,
      `${base}.py`,
      `${stripped}.ts`,
      `${stripped}.tsx`,
      `${stripped}.js`,
      `${base}/index.ts`,
      `${base}/index.js`,
      `${base}/index.php`,
      `${base}/__init__.py`
    ]) {
      const norm = normalizePosix(candidate);
      if (knownFiles.has(norm) && norm !== fromRel) {
        return norm;
      }
    }
  }
  return null;
}

function extractRawImports(ext: string, content: string): string[] {
  const refs: string[] = [];
  if (ext === ".php") {
    for (const match of content.matchAll(PHP_INCLUDE_REGEX)) {
      if (match[1]) {
        refs.push(match[1]);
      }
    }
    return refs;
  }
  if (ext === ".py") {
    for (const match of content.matchAll(PY_IMPORT_REGEX)) {
      const target = match[1] ?? match[2];
      if (target) {
        refs.push(`${target.replace(/^\./, "./").replace(/\./g, "/")}.py`);
      }
    }
    return refs;
  }
  for (const match of content.matchAll(JS_IMPORT_REGEX)) {
    if (match[1] && (match[1].startsWith(".") || match[1].includes("/"))) {
      refs.push(match[1]);
    }
  }
  return refs;
}

function findCycles(adjacency: Map<string, string[]>): string[][] {
  const cycles: string[][] = [];
  const state = new Map<string, "visiting" | "visited">();
  const stack: string[] = [];

  function dfs(node: string): void {
    if (cycles.length >= 15) {
      return;
    }
    state.set(node, "visiting");
    stack.push(node);
    for (const next of adjacency.get(node) ?? []) {
      const nextState = state.get(next);
      if (nextState === "visiting") {
        const startIdx = stack.indexOf(next);
        if (startIdx !== -1) {
          cycles.push([...stack.slice(startIdx), next]);
        }
      } else if (!nextState) {
        dfs(next);
      }
    }
    stack.pop();
    state.set(node, "visited");
  }

  for (const node of [...adjacency.keys()].sort()) {
    if (!state.get(node)) {
      dfs(node);
    }
  }
  return cycles;
}

/**
 * Builds a static internal file dependency graph across PHP includes, JS/TS
 * imports, and Python imports to surface entrypoints, hubs, orphans, and cycles.
 */
export async function analyzeDependencyGraph(
  repoPathInput: string,
  maxEdges = 200
): Promise<DependencyGraphAnalysis> {
  const repoPath = await resolveRepoPath(repoPathInput);
  const allFiles = await glob("**/*", { cwd: repoPath, maxDepth: 6, ignore: SOURCE_SCAN_IGNORE });
  const sourceFiles = allFiles
    .map((file) => normalizePosix(path.relative(repoPath, file)))
    .filter((relPath) => isProductionSourceFile(relPath))
    .sort();

  const knownFiles = new Set(sourceFiles);
  const hasCFiles = sourceFiles.some((file) => {
    const ext = path.extname(file).toLowerCase();
    return ext === ".c" || ext === ".h";
  });
  const cBuildInfo = hasCFiles ? await detectCBuildInfo(repoPath) : undefined;
  const cListedSources = new Set(cBuildInfo?.listedSources ?? []);
  const cMainEntrypoints = new Set<string>();
  const cGuardedHeaders = new Map<string, boolean>();
  const cEdgeDetails: Array<{ from: string; to: string; confidence: CEdgeConfidence }> = [];
  const cUnresolved: CUnresolvedInclude[] = [];

  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  const edges: DependencyEdge[] = [];

  for (const file of sourceFiles) {
    adjacency.set(file, []);
    inDegree.set(file, 0);
    outDegree.set(file, 0);
  }

  for (const file of sourceFiles) {
    let content: string;
    try {
      content = await readFile(path.join(repoPath, file));
    } catch {
      continue;
    }
    const ext = path.extname(file).toLowerCase();
    const seenTargets = new Set<string>();

    if (ext === ".c" || ext === ".h") {
      if (ext === ".h") {
        cGuardedHeaders.set(file, hasIncludeGuard(content));
      } else if (hasMainFunction(content)) {
        cMainEntrypoints.add(file);
      }
      for (const directive of extractCIncludes(content)) {
        const resolved = resolveCInclude(file, directive, knownFiles, cBuildInfo?.includeDirs ?? []);
        if (resolved.status === "resolved" && !seenTargets.has(resolved.target)) {
          seenTargets.add(resolved.target);
          adjacency.get(file)!.push(resolved.target);
          inDegree.set(resolved.target, (inDegree.get(resolved.target) ?? 0) + 1);
          outDegree.set(file, (outDegree.get(file) ?? 0) + 1);
          edges.push({ from: file, to: resolved.target });
          cEdgeDetails.push({ from: file, to: resolved.target, confidence: resolved.confidence });
        } else if (resolved.status === "unresolved") {
          cUnresolved.push({
            from: file,
            target: directive.target,
            line: directive.line,
            form: directive.form === "macro" ? "macro" : "quoted",
            reason: resolved.reason
          });
        }
      }
      continue;
    }

    for (const rawImport of extractRawImports(ext, content)) {
      const target = resolveImportTarget(file, rawImport, knownFiles);
      if (target && !seenTargets.has(target)) {
        seenTargets.add(target);
        adjacency.get(file)!.push(target);
        inDegree.set(target, (inDegree.get(target) ?? 0) + 1);
        outDegree.set(file, (outDegree.get(file) ?? 0) + 1);
        edges.push({ from: file, to: target });
      }
    }
  }

  const sharedHubs: SharedHub[] = sourceFiles
    .filter((file) => (inDegree.get(file) ?? 0) >= 2)
    .map((file) => ({
      file,
      dependents: inDegree.get(file) ?? 0,
      dependencies: outDegree.get(file) ?? 0
    }))
    .sort((a, b) => b.dependents - a.dependents || a.file.localeCompare(b.file))
    .slice(0, 20);

  const entrypoints = sourceFiles
    .filter((file) => {
      const ext = path.extname(file).toLowerCase();
      if (ext === ".c") {
        return cListedSources.has(file) || cMainEntrypoints.has(file);
      }
      return (
        (inDegree.get(file) ?? 0) === 0 &&
        (outDegree.get(file) ?? 0) > 0 &&
        !BACKUP_NAME_HINT.test(path.basename(file))
      );
    })
    .slice(0, 30);

  const orphanDetails: OrphanDetail[] = [];
  const orphanCandidates = sourceFiles
    .filter((file) => {
      const ext = path.extname(file).toLowerCase();
      if (ext === ".c") {
        if (cListedSources.has(file) || cMainEntrypoints.has(file)) {
          return false;
        }
        // Translation units absent from both the build system and graph are low-confidence candidates.
        orphanDetails.push({ file, confidence: "low", reason: "unlisted-translation-unit" });
        return true;
      }
      if (ext === ".h") {
        if ((inDegree.get(file) ?? 0) === 0) {
          orphanDetails.push({ file, confidence: "normal", reason: "unreferenced-header" });
          return true;
        }
        return false;
      }
      return (
        ((inDegree.get(file) ?? 0) === 0 && (outDegree.get(file) ?? 0) === 0) ||
        (BACKUP_NAME_HINT.test(path.basename(file)) && (inDegree.get(file) ?? 0) === 0)
      );
    })
    .slice(0, 30);

  const cycles = findCycles(adjacency);

  if (!hasCFiles) {
    return {
      repoPath,
      fileCount: sourceFiles.length,
      edgeCount: edges.length,
      entrypoints,
      sharedHubs,
      orphanCandidates,
      cycles,
      edges: edges.slice(0, maxEdges)
    };
  }

  const cycleDetails: CycleDetail[] = cycles.map((cycleNodes) => {
    const uniqueNodes = [...new Set(cycleNodes)];
    const headerNodes = uniqueNodes.filter((n) => path.extname(n).toLowerCase() === ".h");
    const guarded = headerNodes.length > 0 && headerNodes.every((n) => cGuardedHeaders.get(n) === true);
    return { nodes: cycleNodes, guarded, severity: guarded ? "low" : "normal" };
  });

  return {
    repoPath,
    fileCount: sourceFiles.length,
    edgeCount: edges.length,
    entrypoints,
    sharedHubs,
    orphanCandidates,
    cycles,
    edges: edges.slice(0, maxEdges),
    edgeDetails: cEdgeDetails.slice(0, maxEdges),
    unresolved: cUnresolved,
    unresolvedCount: cUnresolved.length,
    cycleDetails,
    orphanDetails: orphanDetails.slice(0, 30),
    headerSourcePairs: pairCSourceHeaders(sourceFiles),
    ...(cBuildInfo
      ? {
          cBuildInfo: {
            standards: cBuildInfo.standards,
            standardSources: cBuildInfo.standardSources,
            includeDirs: cBuildInfo.includeDirs,
            buildFiles: cBuildInfo.buildFiles,
            compileCommandsPresent: cBuildInfo.compileCommandsPresent
          }
        }
      : {})
  };
}

/**
 * Renders system-map.md summarizing entrypoints, shared include/import hubs,
 * orphan file candidates, circular dependencies, and an overview diagram.
 */
export function generateSystemMapMarkdown(graph: DependencyGraphAnalysis): string {
  const lines: string[] = [
    "# System Comprehension Map",
    "",
    `- Repository: \`${graph.repoPath}\``,
    `- Production source files scanned: ${graph.fileCount}`,
    `- Internal dependency edges: ${graph.edgeCount}`,
    ""
  ];

  lines.push("## Shared Hubs (High Fan-In)", "");
  if (graph.sharedHubs.length === 0) {
    lines.push("- No high fan-in hubs detected.", "");
  } else {
    for (const hub of graph.sharedHubs) {
      lines.push(`- \`${hub.file}\` — imported by ${hub.dependents} file(s), imports ${hub.dependencies}`);
    }
    lines.push("");
  }

  lines.push("## Entrypoints", "");
  if (graph.entrypoints.length === 0) {
    lines.push("- None isolated.", "");
  } else {
    for (const entry of graph.entrypoints) {
      lines.push(`- \`${entry}\``);
    }
    lines.push("");
  }

  lines.push("## Orphan / Backup Candidates", "");
  if (graph.orphanCandidates.length === 0) {
    lines.push("- None detected.", "");
  } else {
    for (const orphan of graph.orphanCandidates) {
      lines.push(`- \`${orphan}\``);
    }
    lines.push("");
  }

  if (graph.cycles.length > 0) {
    lines.push("## Circular Dependencies", "");
    if (graph.cycleDetails && graph.cycleDetails.length === graph.cycles.length) {
      for (const detail of graph.cycleDetails) {
        const tag = detail.guarded ? " (guarded header cycle, low severity)" : " (unguarded cycle, normal severity)";
        lines.push(`- ${detail.nodes.map((node) => `\`${node}\``).join(" -> ")}${tag}`);
      }
    } else {
      for (const cycle of graph.cycles) {
        lines.push(`- ${cycle.map((node) => `\`${node}\``).join(" -> ")}`);
      }
    }
    lines.push("");
  }

  if (graph.unresolved && graph.unresolved.length > 0) {
    lines.push("## Unresolved Includes", "");
    for (const item of graph.unresolved) {
      lines.push(`- \`${item.from}:${item.line}\` — \`${item.target}\` (${item.reason})`);
    }
    lines.push("");
  }

  if (graph.edges.length > 0) {
    lines.push("## Top Dependency Flows", "", "```mermaid", "flowchart LR");
    const safeId = (name: string) => name.replace(/[^a-zA-Z0-9_]/g, "_");
    for (const edge of graph.edges.slice(0, 25)) {
      lines.push(`  ${safeId(edge.from)}["${edge.from}"] --> ${safeId(edge.to)}["${edge.to}"]`);
    }
    lines.push("```", "");
  }

  return lines.join("\n").trimEnd() + "\n";
}
