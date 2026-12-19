---
id: T-008
title: Create initial recipe index (recipes/javascript/index.json)
epic: E2
description: |
  Create the initial recipe index file with the 2 example recipes. This file will be manually maintained initially and downloaded by the MCP server.
dependencies: [T-006, T-007]
priority: P0
source:
  - 06-recipe-schema-tools.md §3 (Recipe Index Format), §9 (Initial Official Recipes)
  - 04-architecture.md §7.3 (Recipes Directory), §14.3 (Recipe Index)
  - 03-tdd.md §5 (Project Structure)
status: done
acceptance_criteria:
  - recipes/javascript/index.json created with schemaVersion "0.1", ecosystem "javascript"
  - generatedAt timestamp (ISO 8601)
  - source: { name: "official", repo: "migratemate/migratemate", branch: "main", basePath: "recipes" }
  - Contains at least 2 recipe entries matching the examples in 06-recipe-schema-tools.md §3:
    - node-12-to-18 (runtime category, high risk, stable)
    - replace-request-with-fetch (library category, medium risk, stable)
  - Each entry has: id, title, description, path, category, risk, status, requiresTests, tags, source, target, applicability
  - Validates against recipe-index.schema.json
---

## Implementation Notes

Use the exact example from 06-recipe-schema-tools.md §3 (lines 306-372). The path should match where the Markdown recipes will be created in T-018+.