import type { ProjectFinding } from "./workspaceDocs.js";

function escapeCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function generateKnownIssuesMarkdown(findings: ProjectFinding[] = []): string {
  const lines = [
    "# Known Issues Register",
    "",
    "This file separates existing legacy bugs from migration regressions.",
    "",
    "## Existing Bugs",
    "",
    "| ID | Area | Current Behavior | Expected Behavior | Severity | Migration Action |",
    "|---|---|---|---|---|---|"
  ];
  for (const finding of findings) {
    lines.push(
      `| ${finding.id} | ${escapeCell(finding.area)} | ${escapeCell(finding.summary)} | Expected healthy baseline | ${finding.severity} | Track in migration tickets |`
    );
  }
  lines.push(
    "",
    "## Migration Regressions",
    "",
    "| ID | Step | Behavior Before | Behavior After | Status |",
    "|---|---|---|---|---|",
    ""
  );
  return lines.join("\n");
}
