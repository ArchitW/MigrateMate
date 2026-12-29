import path from "node:path";
import { exists } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import { metricsToRisks, scanCodeMetrics } from "./codeMetrics.js";
import { buildGenericAnalysis } from "./generic/analyzeGenericRepo.js";
import { detectManifests } from "./generic/manifestDetectors.js";
import { analyzeJavaScriptRepo } from "./javascript/analyzeJavaScriptRepo.js";
import { summarizeRisks } from "./javascript/riskAnalyzer.js";
import type { RepositoryAnalysis, RepositoryRisk, TestAnalysis } from "./types.js";

const CONFIDENCE_RANK: Record<TestAnalysis["confidence"], number> = { none: 0, low: 1, medium: 2, high: 3 };

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

async function attachCodeMetrics(analysis: RepositoryAnalysis): Promise<RepositoryAnalysis> {
  const metrics = await scanCodeMetrics(analysis.repoPath, { testFiles: analysis.testing.testFiles });
  const metricRisks = metricsToRisks(metrics);
  const risksById = new Map<string, RepositoryRisk>();
  for (const risk of [...analysis.risks, ...metricRisks]) {
    if (!risksById.has(risk.id)) {
      risksById.set(risk.id, risk);
    }
  }
  const risks = [...risksById.values()];
  return {
    ...analysis,
    metrics,
    risks,
    summary: summarizeRisks(risks, analysis.testing)
  };
}

function mergeDependencies(
  primary: Record<string, string>,
  secondary: Record<string, string>
): Record<string, string> {
  return { ...secondary, ...primary };
}

function mergeTesting(a: TestAnalysis, b: TestAnalysis): TestAnalysis {
  return {
    detected: a.detected || b.detected,
    frameworks: unique([...a.frameworks, ...b.frameworks]),
    testScripts: unique([...a.testScripts, ...b.testScripts]),
    testFiles: a.testFiles + b.testFiles,
    coverageDetected: a.coverageDetected || b.coverageDetected,
    confidence: CONFIDENCE_RANK[a.confidence] >= CONFIDENCE_RANK[b.confidence] ? a.confidence : b.confidence
  };
}

/**
 * Analyzes a repository of any language or ecosystem. Uses the detailed
 * JavaScript analyzer when package.json exists, the generic manifest analyzer
 * otherwise, and merges extra ecosystems for multi-language repositories.
 */
export async function analyzeRepository(
  repoPath: string,
  options: { includeFileTree?: boolean; maxDepth?: number } = {}
): Promise<RepositoryAnalysis> {
  const resolved = await resolveRepoPath(repoPath);
  if (!(await exists(path.join(resolved, "package.json")))) {
    return attachCodeMetrics(await buildGenericAnalysis(resolved, await detectManifests(resolved)));
  }

  const js = await analyzeJavaScriptRepo(resolved, options);
  const otherSignals = (await detectManifests(resolved)).filter(
    (signal) => signal.ecosystem !== "javascript" || signal.manifest !== "package.json"
  );
  if (otherSignals.length === 0) {
    return attachCodeMetrics(js);
  }

  const extra = await buildGenericAnalysis(resolved, otherSignals);
  const testing = mergeTesting(js.testing, extra.testing);
  const risksById = new Map<string, RepositoryRisk>();
  for (const risk of [...js.risks, ...extra.risks]) {
    if (!risksById.has(risk.id)) {
      risksById.set(risk.id, risk);
    }
  }
  const risks = [...risksById.values()];
  const versions = { ...(extra.runtime.versions ?? {}), ...(js.runtime.versions ?? {}) };
  const projectName = js.projectName ?? extra.projectName;
  const warnings = unique([...(js.warnings ?? []), ...(extra.warnings ?? [])]);

  return attachCodeMetrics({
    ...js,
    ecosystem:
      Object.keys(js.dependencies).length === 0 &&
      Object.keys(js.devDependencies).length === 0 &&
      extra.ecosystem !== "javascript"
        ? extra.ecosystem
        : js.ecosystem,
    ecosystems: unique([...js.ecosystems, ...extra.ecosystems]),
    packageManager: js.packageManager === "unknown" ? extra.packageManager : js.packageManager,
    languages: unique([...js.languages, ...extra.languages]),
    ...(projectName ? { projectName } : {}),
    manifests: unique([...(js.manifests ?? ["package.json"]), ...(extra.manifests ?? [])]),
    dependencies: mergeDependencies(js.dependencies, extra.dependencies),
    devDependencies: mergeDependencies(js.devDependencies, extra.devDependencies),
    frameworks: unique([...js.frameworks, ...extra.frameworks]),
    buildTools: unique([...js.buildTools, ...extra.buildTools]),
    runtime: {
      ...(js.runtime.node ? { node: js.runtime.node } : {}),
      ...(Object.keys(versions).length > 0 ? { versions } : {}),
      sources: unique([...js.runtime.sources, ...extra.runtime.sources])
    },
    testing,
    risks,
    summary: summarizeRisks(risks, testing),
    ...(warnings.length > 0 ? { warnings } : {})
  });
}
