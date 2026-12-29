import type { RepositoryAnalysis } from "../analyzers/types.js";
import type { MigrationPlanOutput } from "../planning/types.js";
import type { RecipeRecommendation } from "../recipes/recipeMatcherTypes.js";
import type { MissingSkill } from "../skills/skillTypes.js";

export interface ReportMarkdownOptions {
  missingSkills?: MissingSkill[];
  warnings?: string[];
}

function bulletList(items: string[], emptyText: string): string[] {
  if (items.length === 0) {
    return [`- ${emptyText}`];
  }
  return items.map((item) => `- ${item}`);
}

function dependencyList(dependencies: Record<string, string>): string[] {
  const entries = Object.entries(dependencies);
  if (entries.length === 0) {
    return ["- None detected."];
  }
  return entries.map(([name, version]) => `- \`${name}\` ${version}`);
}

export function generateReportMarkdown(
  analysis: RepositoryAnalysis,
  recommendations: RecipeRecommendation[],
  plan: MigrationPlanOutput,
  options: ReportMarkdownOptions = {}
): string {
  const lines: string[] = ["# MigrateMate Repository Report", ""];

  lines.push("## Summary", "");
  lines.push(`- Repository: \`${analysis.repoPath}\``);
  const projectName = analysis.projectName ?? analysis.packageJson?.name;
  if (projectName) {
    const version = analysis.packageJson?.version ? ` ${analysis.packageJson.version}` : "";
    lines.push(`- Project: ${projectName}${version}`);
  }
  lines.push(`- Ecosystem: ${analysis.ecosystem}`);
  if (analysis.ecosystems.length > 1) {
    lines.push(`- Ecosystems: ${analysis.ecosystems.join(", ")}`);
  }
  lines.push(`- Overall risk: ${analysis.summary.overallRisk}`);
  lines.push(`- Migration readiness: ${analysis.summary.migrationReadiness}`);
  lines.push(`- Test confidence: ${analysis.summary.testConfidence}`);
  lines.push(`- Recommended recipes: ${recommendations.length}`);
  lines.push(`- Migration plan steps: ${plan.steps.length}`, "");

  lines.push("## Detected Stack", "");
  lines.push(...bulletList(analysis.languages, "No languages detected."));
  lines.push(`- Frameworks: ${analysis.frameworks.length > 0 ? analysis.frameworks.join(", ") : "None detected"}`);
  lines.push(`- Build tools: ${analysis.buildTools.length > 0 ? analysis.buildTools.join(", ") : "None detected"}`, "");

  lines.push("## Package Manager", "", `- ${analysis.packageManager}`, "");

  lines.push("## Runtime", "");
  let runtimeLines = 0;
  if (analysis.runtime.node) {
    lines.push(`- Node.js: ${analysis.runtime.node}`);
    runtimeLines += 1;
  }
  for (const [name, version] of Object.entries(analysis.runtime.versions ?? {})) {
    if (name !== "node") {
      lines.push(`- ${name}: ${version}`);
      runtimeLines += 1;
    }
  }
  if (runtimeLines === 0) {
    lines.push("- Runtime version: Not specified");
  }
  lines.push(`- Sources: ${analysis.runtime.sources.length > 0 ? analysis.runtime.sources.join(", ") : "None"}`, "");

  const combinedWarnings = [...new Set([...(analysis.warnings ?? []), ...(options.warnings ?? [])])];
  if (combinedWarnings.length > 0) {
    lines.push("## Warnings", "");
    for (const warning of combinedWarnings) {
      lines.push(`- ${warning}`);
    }
    lines.push("");
  }

  lines.push("## Dependencies", "", "### Dependencies", "");
  lines.push(...dependencyList(analysis.dependencies));
  lines.push("", "### Dev Dependencies", "");
  lines.push(...dependencyList(analysis.devDependencies), "");

  lines.push("## Testing", "");
  lines.push(`- Detected: ${analysis.testing.detected ? "yes" : "no"}`);
  lines.push(`- Frameworks: ${analysis.testing.frameworks.length > 0 ? analysis.testing.frameworks.join(", ") : "None detected"}`);
  lines.push(`- Test files: ${analysis.testing.testFiles}`);
  lines.push(`- Test scripts: ${analysis.testing.testScripts.length > 0 ? analysis.testing.testScripts.join(", ") : "None"}`);
  lines.push(`- Coverage detected: ${analysis.testing.coverageDetected ? "yes" : "no"}`);
  lines.push(`- Confidence: ${analysis.testing.confidence}`, "");

  lines.push("## CI/CD", "");
  lines.push(`- Detected: ${analysis.ci.detected ? "yes" : "no"}`);
  lines.push(`- Providers: ${analysis.ci.providers.length > 0 ? analysis.ci.providers.join(", ") : "None"}`);
  lines.push(`- CI runtime versions: ${analysis.ci.nodeVersions.length > 0 ? analysis.ci.nodeVersions.join(", ") : "None"}`, "");

  lines.push("## Docker", "");
  lines.push(`- Detected: ${analysis.docker.detected ? "yes" : "no"}`);
  lines.push(`- Base images: ${analysis.docker.nodeImages.length > 0 ? analysis.docker.nodeImages.join(", ") : "None"}`, "");

  if (analysis.metrics) {
    lines.push("## Code Metrics", "");
    lines.push(`- Scanned source files: ${analysis.metrics.scannedFiles}`);
    lines.push(`- SQL concatenation sites: ${analysis.metrics.sqlConcatenation.count}`);
    lines.push(`- Unguarded redirects: ${analysis.metrics.unguardedRedirects.count}`);
    lines.push(`- Hardcoded secrets: ${analysis.metrics.hardcodedSecrets.count}`);
    lines.push(`- XSS output sinks: ${analysis.metrics.xssSinks.count}`);
    lines.push(`- Deprecated runtime APIs: ${analysis.metrics.deprecatedRuntimeApis.count}`);
    lines.push(`- Silent error suppressions: ${analysis.metrics.errorSuppression.count}`);
    lines.push(`- Webroot clutter files: ${analysis.metrics.webrootClutter.count}`, "");
  }

  lines.push("## Risks", "");
  if (analysis.risks.length === 0) {
    lines.push("No risks detected.", "");
  } else {
    for (const risk of analysis.risks) {
      lines.push(`### ${risk.title} (${risk.severity})`, "");
      if (risk.evidence.length > 0) {
        for (const evidence of risk.evidence) {
          lines.push(`- ${evidence}`);
        }
      } else {
        lines.push("- No evidence details.");
      }
      lines.push("");
    }
  }

  lines.push("## Migration Readiness", "");
  lines.push(`- Readiness: ${analysis.summary.migrationReadiness}`);
  lines.push(`- Overall risk: ${analysis.summary.overallRisk}`);
  lines.push(`- Test confidence: ${analysis.summary.testConfidence}`, "");

  if (options.missingSkills && options.missingSkills.length > 0) {
    lines.push("## Missing Skills", "");
    for (const skill of options.missingSkills) {
      lines.push(`- \`${skill.dependency}\` (${skill.version}, ${skill.dependencyType})`);
    }
    lines.push("");
  }

  lines.push("## Recommended Next Steps", "");
  if (plan.steps.length > 0) {
    for (const step of plan.steps) {
      lines.push(`${step.order}. ${step.title} (${step.type}, risk: ${step.risk})`);
    }
  } else if (recommendations.length > 0) {
    for (const recommendation of recommendations) {
      lines.push(`- ${recommendation.title} (\`${recommendation.recipeId}\`, priority: ${recommendation.priority})`);
    }
  } else {
    lines.push("No migration steps recommended.");
  }
  lines.push("");

  return lines.join("\n").trimEnd() + "\n";
}
