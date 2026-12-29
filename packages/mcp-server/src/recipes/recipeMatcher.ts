import { minimatch } from "minimatch";
import semver from "semver";
import type { RepositoryAnalysis } from "../analyzers/types.js";
import { parseMajorVersion } from "../utils/version.js";
import type {
  RecommendationConfidence,
  RecommendationPriority,
  RecipeRecommendation
} from "./recipeMatcherTypes.js";
import type { RecipeIndex, RecipeIndexEntry, RecipeRisk } from "./recipeTypes.js";

const SCORE_DEPENDENCY = 50;
const SCORE_DEV_DEPENDENCY = 40;
const SCORE_RUNTIME_SOURCE = 30;
const SCORE_INDICATOR = 25;
const SCORE_FILE = 10;
const SCORE_SCRIPT = 10;
const SCORE_TAG = 5;

const PRIORITY_WEIGHT: Record<RecommendationPriority, number> = { low: 1, medium: 2, high: 3 };
const CONFIDENCE_WEIGHT: Record<RecommendationConfidence, number> = { low: 1, medium: 2, high: 3 };
const RISK_WEIGHT: Record<RecipeRisk, number> = { low: 1, medium: 2, high: 3, critical: 4 };

function findDependencyEntry(
  dependencies: Record<string, string>,
  targetName: string
): [string, string] | undefined {
  if (Object.prototype.hasOwnProperty.call(dependencies, targetName)) {
    return [targetName, dependencies[targetName] ?? "*"];
  }
  const lower = targetName.toLowerCase();
  const key = Object.keys(dependencies).find((name) => name.toLowerCase() === lower);
  return key ? [key, dependencies[key] ?? "*"] : undefined;
}

function versionMatchesRange(actualVersion: string, expectedRange: string | undefined): boolean {
  if (!expectedRange || expectedRange === "*") {
    return true;
  }
  const expectedSemver = semver.validRange(expectedRange);
  if (expectedSemver) {
    const actualSemver = semver.validRange(actualVersion);
    if (actualSemver) {
      return semver.intersects(actualSemver, expectedSemver);
    }
    const coerced = semver.coerce(actualVersion);
    if (coerced) {
      return semver.satisfies(coerced.version, expectedSemver);
    }
  }
  const expectedMajor = parseMajorVersion(expectedRange);
  const actualMajor = parseMajorVersion(actualVersion);
  return expectedMajor === undefined || expectedMajor === actualMajor;
}

function isAlreadyAtOrPastTarget(actualVersion: string, targetRange: string | undefined): boolean {
  if (!targetRange || targetRange === "*") {
    return false;
  }
  const targetSemver = semver.validRange(targetRange);
  const targetMin = targetSemver ? semver.minVersion(targetSemver) : semver.coerce(targetRange);
  if (!targetMin) {
    return false;
  }
  const actualSemver = semver.validRange(actualVersion);
  const actualMin = actualSemver ? semver.minVersion(actualSemver) : semver.coerce(actualVersion);
  return actualMin ? semver.gte(actualMin, targetMin) : false;
}

function inferPresentFiles(analysis: RepositoryAnalysis): string[] {
  const files = new Set<string>(analysis.manifests ?? ["package.json"]);
  if (analysis.docker.nodeImages.length > 0) {
    files.add("Dockerfile");
  }
  if (analysis.ci.providers.includes("github-actions")) {
    files.add(".github/workflows/ci.yml");
  }
  if (analysis.ci.providers.includes("gitlab-ci")) {
    files.add(".gitlab-ci.yml");
  }
  if (analysis.ci.providers.includes("circleci")) {
    files.add(".circleci/config.yml");
  }
  if (analysis.ci.providers.includes("jenkins")) {
    files.add("Jenkinsfile");
  }
  if (analysis.ci.providers.includes("bitbucket-pipelines")) {
    files.add("bitbucket-pipelines.yml");
  }
  if (analysis.ci.providers.includes("azure-pipelines")) {
    files.add("azure-pipelines.yml");
  }
  if (analysis.languages.includes("typescript")) {
    files.add("tsconfig.json");
  }
  switch (analysis.packageManager) {
    case "npm":
      files.add("package-lock.json");
      break;
    case "yarn":
      files.add("yarn.lock");
      break;
    case "pnpm":
      files.add("pnpm-lock.yaml");
      break;
    case "bun":
      files.add("bun.lock");
      break;
    case "composer":
      files.add("composer.lock");
      break;
    case "poetry":
      files.add("poetry.lock");
      break;
    case "pipenv":
      files.add("Pipfile.lock");
      break;
    case "bundler":
      files.add("Gemfile.lock");
      break;
    case "go":
      files.add("go.sum");
      break;
    case "cargo":
      files.add("Cargo.lock");
      break;
    default:
      break;
  }
  return [...files];
}

function buildIndicatorTexts(analysis: RepositoryAnalysis): Array<{ label: string; text: string }> {
  const texts: Array<{ label: string; text: string }> = [];
  if (analysis.docker.nodeImages.length > 0) {
    texts.push({ label: "Dockerfile", text: analysis.docker.nodeImages.join("\n") });
  }
  if (analysis.ci.nodeVersions.length > 0) {
    texts.push({ label: "GitHub Actions workflows", text: analysis.ci.nodeVersions.join("\n") });
  }
  texts.push({
    label: "package.json",
    text: JSON.stringify({
      name: analysis.packageJson?.name,
      scripts: analysis.packageJson?.scripts,
      dependencies: analysis.dependencies,
      devDependencies: analysis.devDependencies
    })
  });
  texts.push({
    label: "detected stack",
    text: JSON.stringify({
      ecosystems: analysis.ecosystems,
      languages: analysis.languages,
      frameworks: analysis.frameworks,
      buildTools: analysis.buildTools,
      packageManager: analysis.packageManager,
      manifests: analysis.manifests,
      runtime: analysis.runtime,
      testing: analysis.testing,
      ci: analysis.ci,
      docker: analysis.docker,
      riskIds: analysis.risks.map((risk) => risk.id),
      overallRisk: analysis.summary.overallRisk
    })
  });
  return texts;
}

function buildDetectedTagSet(analysis: RepositoryAnalysis): Set<string> {
  const tags = new Set<string>();
  for (const value of [
    ...analysis.ecosystems,
    ...analysis.languages,
    ...analysis.frameworks,
    ...analysis.buildTools,
    ...analysis.testing.frameworks,
    ...Object.keys(analysis.dependencies),
    ...Object.keys(analysis.devDependencies),
    analysis.packageManager
  ]) {
    if (value && value !== "unknown") {
      tags.add(value.toLowerCase());
    }
  }
  return tags;
}

function confidenceFromScore(score: number): RecommendationConfidence {
  if (score >= 50) {
    return "high";
  }
  if (score >= 25) {
    return "medium";
  }
  return "low";
}

function priorityFrom(confidence: RecommendationConfidence, risk: RecipeRisk): RecommendationPriority {
  const riskIsHigh = risk === "high" || risk === "critical";
  if (confidence === "high" && riskIsHigh) {
    return "high";
  }
  if ((confidence === "high" && risk === "medium") || (confidence === "medium" && riskIsHigh)) {
    return "medium";
  }
  return "low";
}

function scoreRecipe(
  recipe: RecipeIndexEntry,
  analysis: RepositoryAnalysis
): { score: number; evidence: string[] } {
  const applicability = recipe.applicability;
  if (!applicability) {
    return { score: 0, evidence: [] };
  }

  let score = 0;
  let hasStrongMatch = false;
  const evidence: string[] = [];
  const allDependencies = { ...analysis.dependencies, ...analysis.devDependencies };

  for (const packageName of applicability.packageDependencies ?? []) {
    const found = findDependencyEntry(analysis.dependencies, packageName);
    if (found) {
      const [matchedName, version] = found;
      score += SCORE_DEPENDENCY;
      hasStrongMatch = true;
      evidence.push(`Dependency '${matchedName}' found in dependencies at version ${version}`);
    }
  }

  for (const packageName of applicability.packageDevDependencies ?? []) {
    const found = findDependencyEntry(analysis.devDependencies, packageName);
    if (found) {
      const [matchedName, version] = found;
      score += SCORE_DEV_DEPENDENCY;
      hasStrongMatch = true;
      evidence.push(`Dev dependency '${matchedName}' found in devDependencies at version ${version}`);
    }
  }

  const sourceName = recipe.source?.name?.toLowerCase();
  const targetName = recipe.target?.name?.toLowerCase();
  const runtimeVersion =
    sourceName === "node"
      ? analysis.runtime.node
      : sourceName
        ? analysis.runtime.versions?.[sourceName]
        : undefined;
  const depMatch = sourceName ? findDependencyEntry(allDependencies, sourceName) : undefined;
  const currentVersion = runtimeVersion ?? depMatch?.[1];
  if (sourceName && targetName && sourceName === targetName && currentVersion) {
    if (isAlreadyAtOrPastTarget(currentVersion, recipe.target?.versionRange)) {
      return { score: 0, evidence: [] };
    }
  }
  if (sourceName && runtimeVersion) {
    if (versionMatchesRange(runtimeVersion, recipe.source?.versionRange)) {
      const actualMajor = parseMajorVersion(runtimeVersion);
      score += SCORE_RUNTIME_SOURCE;
      hasStrongMatch = true;
      const sourceLabel = analysis.runtime.sources[0] ?? "repository manifest";
      evidence.push(
        sourceName === "node"
          ? `Node.js ${actualMajor ?? runtimeVersion} detected in ${sourceLabel}`
          : `${recipe.source?.name} ${actualMajor ?? runtimeVersion} detected in ${sourceLabel}`
      );
    }
  } else if (sourceName && depMatch) {
    const [matchedName, version] = depMatch;
    if (versionMatchesRange(version, recipe.source?.versionRange)) {
      score += SCORE_RUNTIME_SOURCE;
      hasStrongMatch = true;
      evidence.push(`Source '${matchedName}' matches dependency version ${version}`);
    }
  }

  const indicatorTexts = buildIndicatorTexts(analysis);
  for (const indicator of applicability.indicators ?? []) {
    const lowerIndicator = indicator.toLowerCase();
    const found = indicatorTexts.find((entry) => entry.text.toLowerCase().includes(lowerIndicator));
    if (found) {
      score += SCORE_INDICATOR;
      hasStrongMatch = true;
      evidence.push(`Indicator "${indicator}" found in ${found.label}`);
    }
  }

  const presentFiles = inferPresentFiles(analysis);
  const matchedFiles = new Set<string>();
  for (const pattern of applicability.files ?? []) {
    for (const file of presentFiles) {
      if (matchedFiles.has(file)) {
        continue;
      }
      if (minimatch(file, pattern)) {
        matchedFiles.add(file);
        score += SCORE_FILE;
        evidence.push(`File ${file} exists`);
      }
    }
  }

  for (const scriptName of applicability.scripts ?? []) {
    if (analysis.packageJson?.scripts && scriptName in analysis.packageJson.scripts) {
      score += SCORE_SCRIPT;
      hasStrongMatch = true;
      evidence.push(`Script '${scriptName}' exists in package.json`);
    }
  }

  const detectedTags = buildDetectedTagSet(analysis);
  for (const tag of recipe.tags) {
    if (detectedTags.has(tag.toLowerCase())) {
      score += SCORE_TAG;
      evidence.push(`Tag '${tag}' matches detected repository metadata`);
    }
  }

  if (!hasStrongMatch) {
    return { score: 0, evidence: [] };
  }
  return { score, evidence };
}

/**
 * Matches recipes against a repository analysis. Draft recipes are excluded
 * unless includeDrafts is true; deprecated recipes are always excluded.
 * Recommendations are sorted by priority, confidence, risk, then title.
 */
export async function matchRecipes(
  analysis: RepositoryAnalysis,
  recipeIndex: RecipeIndex,
  includeDrafts = false
): Promise<RecipeRecommendation[]> {
  const recommendations: RecipeRecommendation[] = [];

  for (const recipe of recipeIndex.recipes) {
    if (recipe.status === "deprecated") {
      continue;
    }
    if (recipe.status === "draft" && !includeDrafts) {
      continue;
    }
    const { score, evidence } = scoreRecipe(recipe, analysis);
    if (score <= 0) {
      continue;
    }
    const confidence = confidenceFromScore(score);
    const priority = priorityFrom(confidence, recipe.risk);
    recommendations.push({
      recipeId: recipe.id,
      title: recipe.title,
      priority,
      confidence,
      reason: `Matched signals: ${evidence.slice(0, 3).join("; ")}`,
      evidence,
      risk: recipe.risk,
      requiresTests: recipe.requiresTests
    });
  }

  return sortRecommendations(recommendations);
}

/**
 * Sorts recommendations by priority, confidence, risk, then title.
 */
export function sortRecommendations(recommendations: RecipeRecommendation[]): RecipeRecommendation[] {
  return recommendations.sort(
    (a, b) =>
      PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority] ||
      CONFIDENCE_WEIGHT[b.confidence] - CONFIDENCE_WEIGHT[a.confidence] ||
      RISK_WEIGHT[b.risk] - RISK_WEIGHT[a.risk] ||
      a.title.localeCompare(b.title)
  );
}
