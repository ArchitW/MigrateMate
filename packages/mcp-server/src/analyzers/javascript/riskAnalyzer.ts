import type { PackageJsonData } from "./packageJsonAnalyzer.js";
import type { RuntimeAnalysis } from "./runtimeDetector.js";
import type {
  CiAnalysis,
  DockerAnalysis,
  RepositoryRisk,
  RepositorySummary,
  RiskSeverity,
  TestAnalysis
} from "./types.js";

export const DEFAULT_DEPRECATED_PACKAGES = ["request", "node-sass", "tslint", "babel-eslint"];

const SEVERITY_WEIGHT: Record<RiskSeverity, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4
};

const FRAMEWORK_AGE_RULES: Array<{ packageName: string; name: string; minimumMajor: number }> = [
  { packageName: "react", name: "react", minimumMajor: 17 },
  { packageName: "next", name: "nextjs", minimumMajor: 12 },
  { packageName: "vue", name: "vue", minimumMajor: 2 },
  { packageName: "@angular/core", name: "angular", minimumMajor: 12 },
  { packageName: "express", name: "express", minimumMajor: 4 }
];

export interface RiskAnalyzerInput {
  packageJson?: PackageJsonData;
  runtime: RuntimeAnalysis;
  testing: TestAnalysis;
  ci: CiAnalysis;
  docker: DockerAnalysis;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  lockfiles?: string[];
  deprecatedPackages?: string[];
  buildTools?: string[];
  tsconfig?: { strict?: boolean };
}

function parseMajorVersion(version: string | undefined): number | undefined {
  if (!version) {
    return undefined;
  }
  const match = /(\d+)/.exec(version.replace(/^[\s^~>=<v]+/, ""));
  if (!match?.[1]) {
    return undefined;
  }
  return Number.parseInt(match[1], 10);
}

function formatRiskId(prefix: string, value: string): string {
  return `${prefix}-${value
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")}`;
}

/**
 * Generates repository risk indicators from detector output.
 */
export function analyzeRisks(input: RiskAnalyzerInput): RepositoryRisk[] {
  const risks: RepositoryRisk[] = [];
  const dependencies = { ...input.dependencies, ...(input.packageJson?.dependencies ?? {}) };
  const devDependencies = { ...input.devDependencies, ...(input.packageJson?.devDependencies ?? {}) };
  const allDependencies = { ...dependencies, ...devDependencies };

  // Test confidence
  if (input.testing.confidence === "none") {
    risks.push({
      id: "test-confidence-none",
      title: "No tests detected",
      severity: "high",
      evidence: ["Test confidence is none"]
    });
  } else if (input.testing.confidence === "low") {
    risks.push({
      id: "test-confidence-low",
      title: "Low test confidence",
      severity: "medium",
      evidence: ["Test confidence is low"]
    });
  }

  // Dependency age: pre-1.0 dependencies
  const preOneDependencies = Object.entries(dependencies).filter(([, version]) => {
    const major = parseMajorVersion(version);
    return major === 0;
  });
  if (preOneDependencies.length > 0) {
    risks.push({
      id: "outdated-dependencies",
      title: "Pre-1.0 dependencies detected",
      severity: "medium",
      evidence: preOneDependencies.map(([name, version]) => `dependencies.${name}: ${version}`)
    });
  }

  // Deprecated packages
  const deprecatedPackages = input.deprecatedPackages ?? DEFAULT_DEPRECATED_PACKAGES;
  for (const packageName of deprecatedPackages) {
    if (packageName in allDependencies) {
      const location = packageName in dependencies ? "dependencies" : "devDependencies";
      risks.push({
        id: formatRiskId("deprecated", packageName),
        title: `Deprecated ${packageName} package detected`,
        severity: "medium",
        evidence: [`${location}.${packageName}: ${allDependencies[packageName]}`]
      });
    }
  }

  // Runtime age
  if (input.runtime.node) {
    const runtimeMajor = parseMajorVersion(input.runtime.node);
    if (runtimeMajor !== undefined && runtimeMajor < 18) {
      risks.push({
        id: `runtime-node-${runtimeMajor}`,
        title: `Node.js ${runtimeMajor} detected`,
        severity: runtimeMajor <= 12 ? "high" : "medium",
        evidence:
          input.runtime.sources.length > 0 ? [...input.runtime.sources] : [`runtime.node: ${input.runtime.node}`]
      });
    }
  }

  // Framework age
  for (const rule of FRAMEWORK_AGE_RULES) {
    const version = allDependencies[rule.packageName];
    const major = parseMajorVersion(version);
    if (version && major !== undefined && major < rule.minimumMajor) {
      const location = rule.packageName in dependencies ? "dependencies" : "devDependencies";
      risks.push({
        id: formatRiskId("outdated", rule.name),
        title: `Outdated ${rule.packageName} version detected`,
        severity: "medium",
        evidence: [`${location}.${rule.packageName}: ${version}`]
      });
    }
  }

  // Build complexity
  const buildTools = input.buildTools ?? [];
  if (buildTools.length >= 4) {
    risks.push({
      id: "high-build-complexity",
      title: "Many build tools detected",
      severity: "medium",
      evidence: [`Detected build tools: ${buildTools.join(", ")}`]
    });
  }

  // TypeScript strictness
  if (input.tsconfig && input.tsconfig.strict !== true) {
    risks.push({
      id: "typescript-loose-config",
      title: "TypeScript strict mode is not enabled",
      severity: "low",
      evidence: ["tsconfig.json compilerOptions.strict is not true"]
    });
  }

  // CI availability
  if (!input.ci.detected) {
    risks.push({
      id: "ci-not-detected",
      title: "No CI configuration detected",
      severity: "medium",
      evidence: ["No CI provider detected"]
    });
  }

  // Docker availability
  if (!input.docker.detected) {
    risks.push({
      id: "docker-not-detected",
      title: "No Docker configuration detected",
      severity: "low",
      evidence: ["No Dockerfile or docker-compose file detected"]
    });
  }

  // Multiple lockfiles
  if (input.lockfiles && input.lockfiles.length > 1) {
    risks.push({
      id: "multiple-lockfiles-detected",
      title: "Multiple lockfiles detected",
      severity: "medium",
      evidence: [`Lockfiles: ${input.lockfiles.join(", ")}`]
    });
  }

  return risks;
}

/**
 * Builds the repository summary from risks and test analysis.
 */
export function summarizeRisks(risks: RepositoryRisk[], testing: TestAnalysis): RepositorySummary {
  let overallRisk: RiskSeverity = "low";
  for (const risk of risks) {
    if (SEVERITY_WEIGHT[risk.severity] > SEVERITY_WEIGHT[overallRisk]) {
      overallRisk = risk.severity;
    }
  }

  const testConfidence = testing.confidence;
  let migrationReadiness: RepositorySummary["migrationReadiness"];
  if (overallRisk === "low" && testConfidence === "high") {
    migrationReadiness = "high";
  } else if (overallRisk === "critical" || testConfidence === "none" || testConfidence === "low") {
    migrationReadiness = "low";
  } else {
    migrationReadiness = "medium";
  }

  return { overallRisk, testConfidence, migrationReadiness };
}
