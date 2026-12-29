import type { MigrationPlanOutput } from "../planning/types.js";

export function generateMigrationPlanMarkdown(plan: MigrationPlanOutput): string {
  const lines: string[] = ["# Migration Plan", "", `${plan.title}`, "", `- Repository: \`${plan.repoPath}\``, `- Overall risk: ${plan.overallRisk}`, "", "## Strategy", "", plan.strategy, "", "## Preconditions", ""];
  for (const precondition of plan.preconditions) {
    lines.push(`- ${precondition}`);
  }
  lines.push("", "## Steps", "");
  for (const step of plan.steps) {
    lines.push(`### Step ${step.order}: ${step.title}`, "");
    lines.push(`- Type: ${step.type}`);
    lines.push(`- Priority risk: ${step.risk}`);
    if (step.recipeIds.length > 0) {
      lines.push(`- Recipes: ${step.recipeIds.map((id) => `\`${id}\``).join(", ")}`);
    }
    lines.push("", "#### Risk", "", step.risk, "", "#### Actions", "");
    for (const action of step.actions) {
      lines.push(`- ${action}`);
    }
    lines.push("", "#### Validation", "");
    for (const command of step.validation) {
      lines.push(`- \`${command}\``);
    }
    if (step.exitCriteria && step.exitCriteria.length > 0) {
      lines.push("", "#### Exit Criteria", "");
      for (const criterion of step.exitCriteria) {
        lines.push(`- ${criterion}`);
      }
    }
    lines.push("", "#### Rollback", "", step.rollback, "");
  }
  return lines.join("\n").trimEnd() + "\n";
}
