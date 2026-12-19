---
id: T-007
title: Create recipe index schema JSON (schemas/recipe-index.schema.json)
epic: E2
description: |
  Create the JSON Schema for the recipe index file (recipes/javascript/index.json) validation.
dependencies: [T-001]
priority: P0
source:
  - 06-recipe-schema-tools.md §4 (Recipe Index Schema v0.1)
  - 04-architecture.md §7.4 (Schemas Directory)
status: done
acceptance_criteria:
  - schemas/recipe-index.schema.json created with full schema from 06-recipe-schema-tools.md §4
  - Required fields: schemaVersion, ecosystem, generatedAt, source, recipes
  - Source object: name, repo, branch, basePath (all required)
  - Recipe entries: id, title, description, path, category, risk, status, requiresTests, tags (required)
  - AdditionalProperties: true on source, target, applicability for flexibility
  - additionalProperties: false at root level
  - Enum validation for risk and status
---

## Implementation Notes

Copy the complete schema from 06-recipe-schema-tools.md §4 (lines 382-503).