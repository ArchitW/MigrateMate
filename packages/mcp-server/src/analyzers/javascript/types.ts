export type RiskSeverity = "low" | "medium" | "high" | "critical";
export type TestConfidence = "none" | "low" | "medium" | "high";
export type MigrationReadiness = "low" | "medium" | "high";
export type PackageManager = "npm" | "yarn" | "pnpm" | "bun" | "unknown";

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

export interface JavaScriptRepoAnalysis {
  repoPath: string;
  ecosystem: "javascript";
  languages: ("javascript" | "typescript")[];
  packageManager: PackageManager;
  runtime: {
    node?: string;
    sources: string[];
  };
  packageJson?: {
    name?: string;
    version?: string;
    private?: boolean;
    scripts: Record<string, string>;
  };
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  peerDependencies: Record<string, string>;
  optionalDependencies: Record<string, string>;
  frameworks: string[];
  testing: TestAnalysis;
  buildTools: string[];
  ci: CiAnalysis;
  docker: DockerAnalysis;
  risks: RepositoryRisk[];
  summary: RepositorySummary;
}
