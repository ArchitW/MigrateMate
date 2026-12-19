---
id: T-022
title: Implement language detector (languageDetector.ts)
epic: E3
description: |
  Create the language detection module that identifies JavaScript and TypeScript usage.
dependencies: [T-010, T-018, T-019]
priority: P0
source:
  - 03-tdd.md §9.3 (Language Detection)
  - 04-architecture.md §13.2 (Detector Pattern)
  - 05-core-design.md §11 (JavaScript Analysis Scope)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/languageDetector.ts
  - detectLanguages(repoPath, packageJson): Promise<("javascript" | "typescript")[]>
  - TypeScript detected if: tsconfig.json exists OR .ts/.tsx files exist OR typescript dependency exists
  - JavaScript detected if: .js/.jsx/.mjs/.cjs files exist OR package.json exists
  - Uses utils/fs.ts glob for file existence checks
  - Returns array (e.g., ["javascript"], ["javascript", "typescript"])
---

## Implementation Notes

Detection rules from 03-tdd.md §9.3:
- TypeScript: tsconfig.json OR .ts/.tsx files OR typescript in deps
- JavaScript: .js/.jsx/.mjs/.cjs files OR package.json exists