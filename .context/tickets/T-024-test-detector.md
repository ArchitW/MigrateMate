---
id: T-024
title: Implement test detector (testDetector.ts)
epic: E3
description: |
  Create the test framework detection module that identifies test tools, scripts, files, and coverage.
dependencies: [T-010, T-018, T-019]
priority: P0
source:
  - 03-tdd.md §9.6 (Test Detection)
  - 04-architecture.md §13.2 (Detector Pattern)
  - 05-core-design.md §11 (JavaScript Analysis Scope)
  - 02-prd.md FR-008 (Test Detection)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/testDetector.ts
  - detectTests(repoPath, packageJson): Promise<TestAnalysis>
  - Detects frameworks via deps/devDeps: jest, vitest, mocha, jasmine, ava, cypress, playwright
  - Detects test scripts: script name includes "test" OR command includes known framework
  - Detects test files via glob patterns: **/*.test.js, **/*.test.ts, **/*.spec.js, **/*.spec.ts, **/__tests__/**, test/**, tests/**
  - Detects coverage: script contains "coverage" OR nyc/jest/c8 in deps
  - Calculates confidence: none (no framework, no script, no files), low (script only OR framework only), medium (framework + script OR files), high (framework + script + files)
  - Returns TestAnalysis with detected, frameworks[], testScripts[], testFiles count, coverageDetected, confidence
  - Limits glob depth for performance (maxDepth from analyze_repository input)
---

## Implementation Notes

Confidence rules from 03-tdd.md §9.6:
- none: no test framework, no test script, no test files
- low: test script only or test framework only
- medium: test framework + script OR test files
- high: test framework + script + test files

File patterns from 03-tdd.md §9.6.
Coverage detection: "coverage" in script OR nyc/jest/c8 in deps.