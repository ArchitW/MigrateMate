---
id: T-059
title: Make the MCP language-agnostic across ecosystems
epic: E7
description: |
  Remove JavaScript-only limits from the analyzer, tool schemas, recommendations, planning, reports, and skill contribution flow. Detect ecosystems from manifests, merge indexes, and support partial analysis when no manifest exists.
dependencies: [T-018, T-030, T-058]
priority: P1
source:
  - user request (2026-12-19): mcp must be language agnostic for any project
status: done
acceptance_criteria:
  - Support all recipe-schema ecosystems: javascript, typescript, python, java, php, dotnet, ruby, go, rust, database, general
  - Detect ecosystems and dependencies from common manifests without package.json
  - Repo tools auto-detect ecosystems; ecosystem input is an optional override
  - Multi-ecosystem repos merge recommendations
  - No-manifest repos return partial analysis with a warning
  - Missing ecosystem index gives warnings, not a hard error
  - scaffold_skill and submit_skill_pr work for any ecosystem and create a new index when missing
  - Tests and README updated; live PHP dry run verified
---

## Implementation Notes

- New: `src/ecosystems.ts`, `src/analyzers/types.ts`, `src/analyzers/analyzeRepository.ts`, `src/analyzers/generic/*`.
- Updated: tools, schemas, server, recipe matcher/index/source, planner, reports, skill validation/PR.
- Default recipe source repo changed to `ArchitW/MigrateMate`; `recipes/javascript/index.json` source updated.
- Tests: `tests/unit/languageAgnostic.test.ts` (10 tests); existing tests updated for generic runtime title and warning behavior.
