---
id: T-038
title: Implement safe report file writer
epic: E5
description: |
  Create the safe file writer that writes report files only under .migratemate directory with path traversal protection and overwrite protection.
dependencies: [T-010, T-037]
priority: P0
source:
  - 04-architecture.md §17.3 (Report Writer Safety), §15.2 (File Write Safety), §20.2 (Path traversal mitigation)
  - 03-tdd.md §15.2 (File Write Safety)
  - 06-recipe-schema-tools.md §5 Tool 7 (generate_report)
status: done
acceptance_criteria:
  - packages/mcp-server/src/reports/reportWriter.ts or in generateReport.ts
  - writeReportFiles(repoPath, outputPath, files, overwrite): Promise<{ path, type }[]>
  - Resolves repoPath and outputPath absolutely
  - Ensures outputPath is inside repoPath (prevents path traversal)
  - Creates directory if missing
  - Checks existing files
  - If file exists and overwrite=false: returns REPORT_FILE_EXISTS error for that file
  - If overwrite=true: writes files
  - Only allows writes under <repoPath>/.migratemate/**
  - Returns list of written files with paths and types
  - Uses utils/paths.ts for safety checks
---

## Implementation Notes

Safety rules from 04-architecture.md §15.2, §17.3, §20.3:
- Allowed: <repoPath>/.migratemate/**
- Disallowed: <repoPath>/src/**, <repoPath>/package.json, parent dirs outside repo
- Error codes: REPORT_PATH_UNSAFE, REPORT_FILE_EXISTS, REPORT_WRITE_FAILED