---
id: T-021
title: Implement runtime detector (runtimeDetector.ts)
epic: E3
description: |
  Create the Node.js runtime version detection module that finds Node version from multiple sources.
dependencies: [T-010, T-018, T-019]
priority: P0
source:
  - 03-tdd.md §9.4 (Runtime Detection)
  - 04-architecture.md §13.2 (Detector Pattern)
  - 05-core-design.md §11 (JavaScript Analysis Scope)
  - 02-prd.md FR-007 (Runtime Detection)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/runtimeDetector.ts
  - detectRuntime(repoPath, packageJson): Promise<{ node?: string, sources: string[] }>
  - Sources checked in order:
    1. package.json engines.node
    2. .nvmrc
    3. .node-version
    4. Dockerfile (FROM node:*)
    5. GitHub Actions workflows (node-version)
  - Returns all discovered versions with source labels
  - Uses utils/textSearch.ts for Dockerfile and workflow parsing
  - Node version pattern: semantic version or range (e.g., "12.x", ">=18", "20")
---

## Implementation Notes

Sources from 03-tdd.md §9.4 and 05-core-design.md §11.
Dockerfile pattern from 03-tdd.md §9.9: FROM\s+node:([^\s]+)
GitHub Actions patterns: node-version: with array or single value.