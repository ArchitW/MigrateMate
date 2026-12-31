export type AnalyzerMode = "deepAnalyzer" | "genericOnly";
export type DependencyGraphSupport = "supported" | "none";
export type SeamDetectionSupport = "supported" | "partial" | "none";
export type RecipeCoverageStatus = "present" | "none";

export interface ProfileCapabilities {
  readonly analyzer: AnalyzerMode;
  readonly dependencyGraph: DependencyGraphSupport;
  readonly seamDetection: SeamDetectionSupport;
  readonly recipeCoverage: RecipeCoverageStatus;
}

/**
 * Data-driven ecosystem profile definition. References existing analyzer
 * modules without reimplementing detector logic. Capability flags are
 * declarative metadata only.
 */
export interface ProfileDefinition<Id extends string = string> {
  readonly id: Id;
  readonly label: string;
  readonly manifests?: readonly string[];
  readonly runtimeVersionSources?: readonly string[];
  readonly testRunnerHints?: readonly string[];
  readonly buildHints?: readonly string[];
  readonly ciHints?: readonly string[];
  readonly analyzerRef?: string;
  readonly detectorRefs?: readonly string[];
  readonly dependencyExtractorRef?: string;
  readonly seamHeuristicRef?: string;
  readonly metricExtractorRef?: string;
  readonly capabilities: ProfileCapabilities;
}

export interface ProfileRegistry<T extends ProfileDefinition = ProfileDefinition> {
  readonly profiles: readonly T[];
  readonly ids: readonly T["id"][];
  get(id: string): T | undefined;
  list(): readonly T[];
  has(id: string): boolean;
}
