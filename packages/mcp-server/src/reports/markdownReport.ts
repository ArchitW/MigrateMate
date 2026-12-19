import type { JavaScriptRepoAnalysis } from "../analyzers/javascript/types.js";
import type { MigrationPlanOutput } from "../planning/types.js";
import type { RecipeRecommendation } from "../recipes/recipeMatcherTypes.js";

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
  analysis: JavaScriptRepoAnalysis,
  recommendations: RecipeRecommendation[],
  plan: MigrationPlanOutput
): string {
  const lines: string[] = ["# MigrateMate Repository Report", ""];

  lines.push("## Summary", "");
  lines.push(`- Repository: \`${analysis.repoPath}\``);
  if (analysis.packageJson?.name) {
    const version = analysis.packageJson.version ? ` ${analysis.packageJson.version}` : "";
    lines.push(`- Package: ${analysis.packageJson.name}${version}`);
  }
  lines.push(`- Ecosystem: ${analysis.ecosystem}`);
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
  lines.push(`- Node.js: ${analysis.runtime.node ?? "Not specified"}`);
  lines.push(`- Sources: ${analysis.runtime.sources.length > 0 ? analysis.runtime.sources.join(", ") : "None"}`, "");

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
  lines.push(`- Node versions: ${analysis.ci.nodeVersions.length > 0 ? analysis.ci.nodeVersions.join(", ") : "None"}`, "");

  lines.push("## Docker", "");
  lines.push(`- Detected: ${analysis.docker.detected ? "yes" : "no"}`);
  lines.push(`- Node images: ${analysis.docker.nodeImages.length > 0 ? analysis.docker.nodeImages.join(", ") : "None"}`, "");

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
