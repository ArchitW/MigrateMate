---
id: T-019
title: Implement package.json analyzer (packageJsonAnalyzer.ts)
epic: E3
description: |
  Create the package.json reading and parsing module that extracts all relevant metadata from package.json.
dependencies: [T-010, T-018]
priority: P0
source:
  - 03-tdd.md §9.1 (analyzeJavaScriptRepo pseudo-flow), §9.3-9.7 (Language, Runtime, Framework, Build Tool Detection)
  - 04-architecture.md §13.1 (Analyzer Orchestrator), §13.2 (Detector Pattern)
  - 05-core-design.md §11 (JavaScript Analysis Scope)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/packageJsonAnalyzer.ts
  - readPackageJson(repoPath): reads and parses package.json, throws PACKAGE_JSON_NOT_FOUND or PACKAGE_JSON_INVALID
  - Extracts: name, version, private, scripts, dependencies, devDependencies, peerDependencies, optionalDependencies, engines.node
  - Returns typed object with all fields
  - Handles missing optional fields gracefully
  - Uses utils/fs.ts and utils/json.ts
---

## Implementation Notes

Files to analyze from 05-core-design.md §11:
- package.json (primary)
- Also reads: tsconfig.json, jsconfig.json, .babelrc, babel.config.js, webpack.config.js, vite.config.js, rollup.config.js, .eslintrc*, eslint.config.*, .prettierrc*, jest.config.*, vitest.config.*, mocha.opts