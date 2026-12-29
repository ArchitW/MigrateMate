import type { Ecosystem } from "../ecosystems.js";

export type RiskSeverity = "low" | "medium" | "high" | "critical";
export type TestConfidence = "none" | "low" | "medium" | "high";
export type MigrationReadiness = "low" | "medium" | "high";
export type PackageManager =
  | "npm"
  | "yarn"
  | "pnpm"
  | "bun"
  | "pip"
  | "poetry"
  | "pipenv"
  | "uv"
  | "composer"
  | "maven"
  | "gradle"
  | "sbt"
  | "leiningen"
  | "nuget"
  | "bundler"
  | "go"
  | "cargo"
  | "unknown";

export interface RuntimeAnalysis {
  node?: string;
  /** Detected runtime versions by runtime name, for example { python: "3.11" }. */
  versions?: Record<string, string>;
  sources: string[];
}

export interface RepositoryRisk {
  id: string;
  title: string;
  severity: RiskSeverity;
  evidence: string[];
}

export interface TestAnalysis {
  detected: boolean;
  frameworks: string[];
  testScripts: string[];
  testFiles: number;
  coverageDetected: boolean;
  confidence: TestConfidence;
}

export interface CiAnalysis {
  detected: boolean;
  providers: string[];
  nodeVersions: string[];
}

export interface DockerAnalysis {
  detected: boolean;
  nodeImages: string[];
}

export interface RepositorySummary {
  overallRisk: RiskSeverity;
  testConfidence: TestConfidence;
  migrationReadiness: MigrationReadiness;
}

export interface MetricSample {
  file: string;
  line: number;
  detail: string;
}

export interface CodeMetricEntry {
  count: number;
  files: number;
  samples: MetricSample[];
}

export interface CodeMetrics {
  scannedFiles: number;
  testFiles: number;
  sqlConcatenation: CodeMetricEntry;
  unguardedRedirects: CodeMetricEntry;
  hardcodedSecrets: CodeMetricEntry;
  xssSinks: CodeMetricEntry;
  deprecatedRuntimeApis: CodeMetricEntry;
  errorSuppression: CodeMetricEntry;
  webrootClutter: CodeMetricEntry;
}

export interface RepositoryAnalysis {
  repoPath: string;
  /** Primary detected ecosystem. */
  ecosystem: Ecosystem;
  /** All detected ecosystems. */
  ecosystems: Ecosystem[];
  languages: string[];
  packageManager: PackageManager;
  runtime: RuntimeAnalysis;
  packageJson?: {
    name?: string;
    version?: string;
    private?: boolean;
    scripts: Record<string, string>;
  };
  projectName?: string;
  manifests?: string[];
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
  optionalDependencies: Record<string, string>;
  frameworks: string[];
  testing: TestAnalysis;
  buildTools: string[];
  ci: CiAnalysis;
  docker: DockerAnalysis;
  metrics?: CodeMetrics;
  risks: RepositoryRisk[];
  summary: RepositorySummary;
  warnings?: string[];
}

/** Legacy alias kept for existing imports. */
export type JavaScriptRepoAnalysis = RepositoryAnalysis;
