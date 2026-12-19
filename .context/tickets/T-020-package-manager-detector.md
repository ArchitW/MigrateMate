---
id: T-020
title: Implement package manager detector (packageManagerDetector.ts)
epic: E3
description: |
  Create the package manager detection module that identifies npm, yarn, pnpm, or bun from lockfiles.
dependencies: [T-010, T-018]
priority: P0
source:
  - 03-tdd.md §9.2 (Package Manager Detection)
  - 04-architecture.md §13.2 (Detector Pattern)
  - 05-core-design.md §11 (JavaScript Analysis Scope)
  - 02-prd.md FR-004 (Package Manager Detection)
status: done
acceptance_criteria:
  - packages/mcp-server/src/analyzers/javascript/packageManagerDetector.ts
  - detectPackageManager(repoPath): Promise<PackageManager>
  - Rules: pnpm-lock.yaml -> pnpm, yarn.lock -> yarn, package-lock.json -> npm, bun.lock/bun.lockb -> bun, none -> unknown
  - Multiple lockfiles: return primary (priority: pnpm > yarn > npm > bun) + add "multiple-lockfiles-detected" risk
  - Uses utils/fs.ts for file existence checks
  - Returns "unknown" if no lockfile found
---

## Implementation Notes

Priority order from 03-tdd.md §9.2:
1. pnpm
2. yarn
3. npm
4. bun

Risk for multiple lockfiles from 03-tdd.md §9.2.