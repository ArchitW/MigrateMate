---
id: T-025
title: Implement build tool detector (buildToolDetector.ts)
epic: E3
description: |
  Create the build tool detection module that identifies build tools from dependencies and config files.
dependencies: [T-018, T-019]
priority: P0
source:
  - 03-tdd.md §9.7 (Build Tool Detection)
  - 04-architecture.md §13.2 (Detector Pattern)
  - 05-core-design.md §11 (JavaScript Analysis Scope)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/buildToolDetector.ts
  - detectBuildTools(packageJson): string[]
  - Checks dependencies and devDependencies for: typescript, webpack, vite, rollup, parcel, babel, swc, esbuild, tsup
  - Also checks for config files: webpack.config.*, vite.config.*, rollup.config.*, babel.config.*, tsup.config.*
  - Returns array of detected build tool names
---

## Implementation Notes

Build tools from 03-tdd.md §9.7 and 05-core-design.md §11:
- typescript, webpack, vite, rollup, parcel, babel, swc, esbuild, tsup