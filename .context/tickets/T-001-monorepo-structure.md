---
id: T-001
title: Create monorepo structure with package.json, pnpm-workspace.yaml, tsconfig.base.json
epic: E1
description: |
  Set up the root monorepo structure for MigrateMate. Create the workspace configuration files that define the project structure, shared TypeScript configuration, and package manager setup.
dependencies: []
priority: P0
source: 
  - 04-architecture.md §32 (Recommended Final Repo Layout)
  - 03-tdd.md §5 (Project Structure)
  - 06-recipe-schema-tools.md §10 (First Implementation Modules)
status: done
acceptance_criteria:
  - Root package.json with workspace configuration
  - pnpm-workspace.yaml defining packages/mcp-server, recipes, schemas
  - tsconfig.base.json with shared TypeScript settings (target ES2022, moduleResolution bundler, strict mode)
  - Directory structure: packages/, recipes/, schemas/, docs/
  - .gitignore with node_modules, dist, .cache, coverage
  - README.md placeholder
  - LICENSE file (decision needed - see Q9)
  - CONTRIBUTING.md placeholder
---

## Implementation Notes

Root package.json should include:
- name: "migratemate" (private: true)
- workspaces: ["packages/*"]
- scripts: { "build": "pnpm -r run build", "test": "pnpm -r run test", "lint": "..." }
- devDependencies: typescript, vitest, @types/node

tsconfig.base.json should extend in package tsconfigs.