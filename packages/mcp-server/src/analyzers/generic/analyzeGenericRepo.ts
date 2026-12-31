import type { Ecosystem } from "../../ecosystems.js";
import { resolveRepoPath } from "../../utils/paths.js";
import { detectCBuildInfo } from "../c/cIncludeExtractor.js";
import { analyzeRisks, summarizeRisks } from "../javascript/riskAnalyzer.js";
import type { RepositoryAnalysis, RepositoryRisk, TestAnalysis } from "../types.js";
import {
  detectGenericBuildTools,
  detectGenericCi,
  detectGenericDocker,
  detectGenericTests,
  detectLanguages,
  detectRuntimeVersionFiles
} from "./genericDetectors.js";
import { detectManifests, type ManifestSignal } from "./manifestDetectors.js";

const LANGUAGE_FOR_ECOSYSTEM: Record<Ecosystem, string[]> = {
  javascript: ["javascript"],
  typescript: ["typescript"],
  python: ["python"],
  java: ["java"],
  php: ["php"],
  dotnet: ["csharp", "vb", "fsharp"],
  ruby: ["ruby"],
  go: ["go"],
  rust: ["rust"],
  c: ["c"],
  cpp: ["cpp"],
  perl: ["perl"],
  swift: ["swift", "objc"],
  dart: ["dart"],
  database: ["sql"],
  general: []
};

const ECOSYSTEM_FOR_LANGUAGE: Record<string, Ecosystem> = {
  javascript: "javascript",
  typescript: "javascript",
  python: "python",
  java: "java",
  kotlin: "java",
  scala: "java",
  php: "php",
  csharp: "dotnet",
  vb: "dotnet",
  fsharp: "dotnet",
  ruby: "ruby",
  go: "go",
  rust: "rust",
  c: "c",
  cpp: "cpp",
  perl: "perl",
  swift: "swift",
  objc: "swift",
  dart: "dart",
  sql: "database"
};

function mergeSignalDependencies(target: Record<string, string>, incoming: Record<string, string>): void {
  for (const [name, version] of Object.entries(incoming)) {
    const existing = target[name];
    if (existing === undefined || (existing === "*" && version !== "*")) {
      target[name] = version;
    }
  }
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

function prioritizeRootSignals(signals: ManifestSignal[]): ManifestSignal[] {
  return [...signals].sort((a, b) => {
    const depthDiff = a.manifest.split("/").length - b.manifest.split("/").length;
    return depthDiff;
  });
}

/**
 * Builds a language-agnostic analysis from detected manifest signals and
 * generic file detectors.
 */
export async function buildGenericAnalysis(
  repoPath: string,
  signals: ManifestSignal[]
): Promise<RepositoryAnalysis> {
  const warnings: string[] = [];
  if (signals.length === 0) {
    warnings.push(
      "No recognized project manifest file was found. Analysis uses file extensions only and has no dependencies."
    );
  }

  const detectedLanguages = await detectLanguages(repoPath);
  const cBuild =
    detectedLanguages.includes("c") || signals.some((signal) => signal.ecosystem === "c")
      ? await detectCBuildInfo(repoPath)
      : null;
  const ecosystems: Ecosystem[] = unique(signals.map((signal) => signal.ecosystem));
  if (ecosystems.length === 0) {
    for (const language of detectedLanguages) {
      const ecosystem = ECOSYSTEM_FOR_LANGUAGE[language];
      if (ecosystem && !ecosystems.includes(ecosystem)) {
        ecosystems.push(ecosystem);
      }
    }
  } else if (
    detectedLanguages.includes("c") &&
    !ecosystems.includes("c") &&
    cBuild &&
    (cBuild.standards.length > 0 || cBuild.buildFiles.length > 0)
  ) {
    const hasRootCBuild = cBuild.buildFiles.some((file) => !file.includes("/"));
    const hasRootManifest = signals.some((signal) => !signal.manifest.includes("/"));
    if (hasRootCBuild && !hasRootManifest) {
      ecosystems.unshift("c");
    } else {
      ecosystems.push("c");
    }
  }
  const primary = ecosystems[0] ?? "general";
  const languages = unique([
    ...detectedLanguages,
    ...ecosystems.flatMap((ecosystem) =>
      detectedLanguages.length > 0 && ecosystem === "dotnet" ? [] : LANGUAGE_FOR_ECOSYSTEM[ecosystem]
    )
  ]);

  const prioritizedSignals = prioritizeRootSignals(signals);
  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {};
  const versions: Record<string, string> = {};
  const runtimeSources: string[] = [];
  const lockfiles: string[] = [];
  for (const signal of prioritizedSignals) {
    mergeSignalDependencies(dependencies, signal.dependencies);
    mergeSignalDependencies(devDependencies, signal.devDependencies);
    for (const [runtime, version] of Object.entries(signal.runtimeVersions)) {
      if (!(runtime in versions)) {
        versions[runtime] = version;
        runtimeSources.push(signal.manifest);
      }
    }
    lockfiles.push(...signal.lockfiles);
  }

  const versionFiles = await detectRuntimeVersionFiles(repoPath);
  for (const [runtime, value] of Object.entries(versionFiles)) {
    if (!(runtime in versions)) {
      versions[runtime] = value.version;
      runtimeSources.push(value.source);
    }
  }
  if (cBuild) {
    const std = cBuild.standards[0];
    if (std && !("c" in versions)) {
      versions.c = std;
      runtimeSources.push(...cBuild.standardSources);
    }
  }

  const allDependencies = { ...dependencies, ...devDependencies };
  const manifests = unique(prioritizedSignals.map((signal) => signal.manifest));
  const testing = await detectGenericTests(repoPath, allDependencies, manifests);
  const buildTools = detectGenericBuildTools(signals, allDependencies);
  const ci = await detectGenericCi(repoPath);
  const docker = await detectGenericDocker(repoPath);

  const runtime = {
    ...(versions.node ? { node: versions.node } : {}),
    ...(Object.keys(versions).length > 0 ? { versions } : {}),
    sources: unique(runtimeSources)
  };

  const risks: RepositoryRisk[] = analyzeRisks({
    runtime,
    testing,
    ci,
    docker,
    dependencies,
    devDependencies,
    lockfiles: unique(lockfiles),
    buildTools
  });
  if (signals.length === 0) {
    risks.push({
      id: "no-project-manifest",
      title: "No recognized project manifest detected",
      severity: "medium",
      evidence: [warnings[0] as string]
    });
  }
  const summary = summarizeRisks(risks, testing);
  const rootSignals = signals.filter((signal) => !signal.manifest.includes("/"));
  const packageManager =
    rootSignals.find((signal) => signal.packageManager)?.packageManager ??
    signals.find((signal) => signal.packageManager)?.packageManager ??
    "unknown";
  const projectName =
    rootSignals.length > 0
      ? rootSignals.find((signal) => signal.projectName)?.projectName
      : signals.find((signal) => signal.projectName)?.projectName;

  return {
    repoPath,
    ecosystem: primary,
    ecosystems,
    languages,
    packageManager,
    runtime,
    ...(projectName ? { projectName } : {}),
    ...(manifests.length > 0 ? { manifests } : {}),
    dependencies,
    devDependencies,
    peerDependencies: {},
    optionalDependencies: {},
    frameworks: unique(signals.flatMap((signal) => signal.frameworks)),
    testing,
    buildTools,
    ci,
    docker,
    risks,
    summary,
    ...(warnings.length > 0 ? { warnings } : {})
  };
}

/**
 * Analyzes any repository without requiring package.json. Uses manifest files
 * and file extension detection, and returns a partial result with a warning
 * when no recognized manifest exists.
 */
export async function analyzeGenericRepo(repoPath: string): Promise<RepositoryAnalysis> {
  const resolved = await resolveRepoPath(repoPath);
  const signals = await detectManifests(resolved);
  return buildGenericAnalysis(resolved, signals);
}

export type { TestAnalysis };
