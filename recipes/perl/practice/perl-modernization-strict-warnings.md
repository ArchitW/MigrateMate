---
id: perl-modernization-strict-warnings
title: Modernize Legacy Perl with strict, warnings, and Modern CPAN Modules
description: Stabilize legacy Perl 5 scripts by introducing strict/warnings, lexical filehandles, and modern dependency hygiene behind characterization tests.
ecosystem: perl
category: practice
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - perl
  - modernization
  - legacy
  - safety
source:
  name: perl-legacy
  versionRange: "5.x"
target:
  name: perl-modern
  versionRange: "5.x"
applicability:
  files:
    - cpanfile
    - Makefile.PL
  indicators:
    - "#!/usr/bin/perl"
    - "use strict"
validation:
  commands:
    - prove -l t
rollback:
  strategy: Revert per-module strict/warnings edits while keeping characterization tests in t/.
relatedRecipes:
  - golden-master-approval-testing
---

# Modernize Legacy Perl with `strict`, `warnings`, and Modern CPAN Modules

## Summary

Legacy Perl scripts without `use strict;` and `use warnings;`, using bareword
filehandles or two-argument `open`, hide typos and silent failures. Enable
`strict` and `warnings` one file at a time behind characterization tests
(`T-001`) before upgrading runtimes or replacing legacy CGI scripts.

## When to Use

- Perl `.pl`/`.pm` files lack `use strict;` / `use warnings;` or use bareword global filehandles.

## Pre-checks

- Run syntax check (`perl -c`) across scripts and capture baseline test outputs (`prove -l t` or golden-master CLI outputs).
- Check supported Perl release policy via `perldoc perlpolicy`.

## Risks

- Adding `use strict;` / `use warnings;` across the entire repo at once generates noisy breakage.
- Switching two-argument `open(FH, $path)` to three-argument lexical `open(my $fh, '<', $path)` fixes command-injection risks but requires checking callers relying on pipe syntax.

## Migration Steps

1. Pin baseline behavior with characterization tests (`golden-master-approval-testing`) for critical scripts (`T-001`).
   - Validation: Baseline tests pass cleanly.
   - Exit criteria: Observable outputs are pinned.
2. Per module, add `use strict; use warnings;`, declare variables with `my`, and convert bareword two-argument `open` calls to lexical three-argument `open` with explicit error checks.
   - Validation: `perl -c <file>` and `prove -l t` pass after each file.
   - Exit criteria: Zero syntax/warning regressions in migrated modules.
3. Document CPAN dependencies in `cpanfile` and remove obsolete core-removed assumptions.

## Validation

- Run `perl -c` across touched files and `prove -l t`.

## Rollback

Revert only the failing module's modernization commit.

## Research

- [Perl Documentation — `perlpolicy`](https://perldoc.perl.org/perlpolicy) - checked 2026-12-30 (official Perl support and deprecation policy)
