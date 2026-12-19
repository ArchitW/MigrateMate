---
id: T-054
title: Create CONTRIBUTING.md with recipe contribution guide
epic: E6
description: |
  Create the contributing guide with recipe contribution workflow and PR checklist.
dependencies: [T-001]
priority: P1
source:
  - 05-core-design.md §18 (Community Contribution Model)
  - 04-architecture.md §28 (Open-Source Architecture)
  - 02-prd.md NFR-007 (Open Source Friendliness)
status: done
acceptance_criteria:
  - CONTRIBUTING.md at root
  - Sections: How to Contribute, Recipe Contribution Workflow, Recipe PR Checklist, Code Contributions, Issue Reporting
  - Workflow from 04-architecture.md §28.2:
    1. Contributor adds Markdown recipe
    2. Contributor updates index.json
    3. CI validates schema
    4. Maintainer reviews migration safety
    5. PR merged
    6. MCP users refresh recipes
  - PR Checklist from 05-core-design.md §18:
    - [ ] Recipe has frontmatter
    - [ ] Recipe includes summary
    - [ ] Recipe includes pre-checks
    - [ ] Recipe includes migration steps
    - [ ] Recipe includes validation
    - [ ] Recipe includes rollback notes
    - [ ] Recipe avoids unsafe automatic changes
    - [ ] Recipe is ecosystem-specific
  - Code contribution guidelines: TypeScript, tests, linting
---

## Implementation Notes

Recipe PR checklist from 05-core-design.md §18 (lines 886-897).