import type { RecipeRecommendation } from "../recipes/recipeMatcherTypes.js";

const PRIORITY_HEADINGS = [
  ["high", "## High Priority"],
  ["medium", "## Medium Priority"],
  ["low", "## Low Priority"]
] as const;

export function generateRecommendedRecipesMarkdown(recommendations: RecipeRecommendation[]): string {
  const lines: string[] = ["# Recommended Recipes", ""];
  for (const [priority, heading] of PRIORITY_HEADINGS) {
    lines.push(heading, "");
    const items = recommendations.filter((recommendation) => recommendation.priority === priority);
    if (items.length === 0) {
      lines.push("No recommendations in this priority.", "");
      continue;
    }
    for (const item of items) {
      lines.push(`### ${item.title}`, "");
      lines.push(`- Recipe ID: \`${item.recipeId}\``);
      lines.push(`- Confidence: ${item.confidence}`);
      lines.push(`- Risk: ${item.risk}`);
      lines.push(`- Requires tests: ${item.requiresTests ? "yes" : "no"}`);
      lines.push(`- Reason: ${item.reason}`);
      if (item.evidence.length > 0) {
        lines.push("- Evidence:");
        for (const evidence of item.evidence) {
          lines.push(`  - ${evidence}`);
        }
      }
      lines.push("");
    }
  }
  return lines.join("\n").trimEnd() + "\n";
}
