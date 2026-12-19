---
id: T-058
title: Add skill gap detection, universal skill template, scaffold_skill, and consent-based submit_skill_pr
epic: E7
description: |
  Detect dependencies that no skill covers. Scaffold a new skill from a universal template and require live research. Open a pull request for a completed skill only after explicit user consent.
dependencies: [T-032, T-033]
priority: P1
source:
  - user request (2026-12-19): new skill detection, universal template, live research, consent before PR
status: done
acceptance_criteria:
  - Universal skill template at templates/skill.md
  - recommend_recipes returns missingSkills for uncovered dependencies
  - scaffold_skill returns filled draft, path, index entry, and live-research instructions
  - submit_skill_pr validates frontmatter and requires a Research section with a real URL and check date
  - submit_skill_pr returns a consent summary and does nothing until confirmed: true
  - After consent, clone repo, push branch, update index.json, and open PR with GITHUB_TOKEN
  - Target repo defaults to ArchitW/MigrateMate with repo override
  - Unit tests for detection, scaffold, consent, validation, push, and PR paths
---

## Implementation Notes

- New modules: `packages/mcp-server/src/skills/skillTemplate.ts`, `skillGaps.ts`, `skillTypes.ts`, `skillValidation.ts`, `skillPullRequest.ts`.
- New tools: `scaffold_skill`, `submit_skill_pr` in `packages/mcp-server/src/tools/`.
- New error codes: `DEPENDENCY_NOT_FOUND`, `SKILL_TEMPLATE_MISSING`, `SKILL_INVALID`, `SKILL_RESEARCH_REQUIRED`, `SKILL_EXISTS`, `GIT_COMMAND_FAILED`, `SKILL_PUSH_FAILED`, `GITHUB_PR_FAILED`.
- Tests: `packages/mcp-server/tests/unit/skillTools.test.ts` (10 tests).
