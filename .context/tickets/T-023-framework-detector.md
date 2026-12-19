---
id: T-023
title: Implement framework detector (frameworkDetector.ts)
epic: E3
description: |
  Create the framework detection module that identifies common JS frameworks from dependencies.
dependencies: [T-018, T-019]
priority: P0
source:
  - 03-tdd.md §9.5 (Framework Detection)
  - 04-architecture.md §13.2 (Detector Pattern)
  - 05-core-design.md §11 (JavaScript Analysis Scope)
  - 02-prd.md FR-009 (Framework Detection)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/frameworkDetector.ts
  - detectFrameworks(packageJson): string[]
  - Checks dependencies and devDependencies against known framework packages:
    - express, fastify, koa, @nestjs/core, react, next, vue, @angular/core, svelte
  - Returns array of detected framework names (e.g., ["express", "react"])
  - Uses dependency map from 03-tdd.md §9.5
---

## Implementation Notes

Framework map from 03-tdd.md §9.5:
```typescript
const FRAMEWORK_DEPENDENCIES = {
  express: "express",
  fastify: "fastify",
  koa: "koa",
  nestjs: "@nestjs/core",
  react: "react",
  nextjs: "next",
  vue: "vue",
  angular: "@angular/core",
  svelte: "svelte"
};
```