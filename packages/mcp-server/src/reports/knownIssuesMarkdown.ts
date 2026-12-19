export function generateKnownIssuesMarkdown(): string {
  return [
    "# Known Issues Register",
    "",
    "This file separates existing legacy bugs from migration regressions.",
    "",
    "## Existing Bugs",
    "",
    "| ID | Area | Current Behavior | Expected Behavior | Severity | Migration Action |",
    "|---|---|---|---|---|---|",
    "",
    "## Migration Regressions",
    "",
    "| ID | Step | Behavior Before | Behavior After | Status |",
    "|---|---|---|---|---|",
    ""
  ].join("\n");
}
