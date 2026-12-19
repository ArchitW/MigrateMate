---
id: T-006
title: Create recipe schema JSON (schemas/recipe.schema.json)
epic: E2
description: |
  Create the JSON Schema for MigrateMate recipe frontmatter validation. This schema defines all required and optional fields for recipe metadata.
dependencies: [T-001]
priority: P0
source:
  - 06-recipe-schema-tools.md §2 (Recipe Schema v0.1)
  - 04-architecture.md §7.4 (Schemas Directory), §32 (Recommended Final Repo Layout)
  - 03-tdd.md §5 (Project Structure)
status: done
acceptance_criteria:
  - schemas/recipe.schema.json created with full schema from 06-recipe-schema-tools.md §2
  - Required fields: id, title, description, ecosystem, category, risk, status, requiresTests, tags
  - additionalProperties: false for strict validation
  - Enum values for ecosystem, category, risk, status matching specification
  - Pattern validation for id and tags (kebab-case)
  - Source/target objects with name and versionRange
  - Applicability object with files, packageDependencies, packageDevDependencies, scripts, indicators
  - Validation.commands, rollback.strategy, relatedRecipes, maintainers
  - $schema and $id fields set correctly
---

## Implementation Notes

Copy the complete schema from 06-recipe-schema-tools.md §2 (lines 73-290). This is the authoritative schema definition.