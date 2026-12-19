---
id: T-010
title: Implement utility modules (fs.ts, paths.ts, json.ts, textSearch.ts, errors.ts, logger.ts)
epic: E2
description: |
  Create shared utility modules for filesystem operations, path safety, JSON handling, text search, error construction, and logging.
dependencies: [T-002]
priority: P0
source:
  - 04-architecture.md §6.10 (Utility and Safety Layer), §21 (Error Architecture), §25 (Observability)
  - 03-tdd.md §5 (Project Structure - utils/)
status: done
acceptance_criteria:
  - packages/mcp-server/src/utils/fs.ts: readFile, writeFile, ensureDir, exists, glob, readJson, writeJson
  - packages/mcp-server/src/utils/paths.ts: resolveRepoPath, resolveCachePath, resolveOutputPath, isPathSafe, normalizePath
  - packages/mcp-server/src/utils/json.ts: parseJson, stringifyJson with error handling
  - packages/mcp-server/src/utils/textSearch.ts: searchInFiles, findFilesWithPattern
  - packages/mcp-server/src/utils/errors.ts: MigrateMateError class, error codes from §21.3, toToolError helper
  - packages/mcp-server/src/utils/logger.ts: debug, info, warn, error writing to stderr, controlled by MIGRATEMATE_LOG_LEVEL
  - Path safety: prevents traversal outside cache dir and repo output dir
  - All functions have JSDoc comments
---

## Implementation Notes

Key safety functions from 04-architecture.md §15.2, §20.3:
- Allowed writes: ~/.migratemate/cache/**, <repoPath>/.migratemate/**
- Disallowed: production source files, parent dirs outside repo
- Error codes from §21.3: INVALID_REPO_PATH, PACKAGE_JSON_NOT_FOUND, RECIPE_INDEX_NOT_FOUND, CACHE_PATH_UNSAFE, REPORT_PATH_UNSAFE, etc.