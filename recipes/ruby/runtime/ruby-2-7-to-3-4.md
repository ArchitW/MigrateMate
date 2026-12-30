---
id: ruby-2-7-to-3-4
title: Upgrade Ruby 2.7 to Ruby 3.4
description: Upgrade EOL Ruby 2.7 (and 3.x) codebases incrementally to supported Ruby 3.4, resolving keyword-argument separation and removed stdlib gems.
ecosystem: ruby
category: runtime
risk: high
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
freshness:
  product: ruby
  cycle: "3.4"
tags:
  - ruby
  - runtime
  - upgrade
source:
  name: ruby
  versionRange: "2.7"
target:
  name: ruby
  versionRange: "3.4"
applicability:
  files:
    - Gemfile
    - .ruby-version
  indicators:
    - "ruby "
validation:
  commands:
    - bundle exec rspec
rollback:
  strategy: Revert .ruby-version, Gemfile, Gemfile.lock, and compatibility fixes to the prior Ruby minor tag.
relatedRecipes:
  - rails-6-to-7
  - rails-7-to-8
---

# Upgrade Ruby 2.7 to Ruby 3.4

> **EOL Notice:** Ruby `2.7` reached EOL on `2023-03-31`, `3.2` on `2026-04-01`, and `3.3` approaches EOL on `2027-03-31`. Target **Ruby `3.4`** (`2028-03-31`; Ruby `4.0`/`4.1` are also available).
> Source (checked 2026-12-30): [endoflife.date — Ruby](https://endoflife.date/ruby).

## Summary

Ruby 3.0 separated positional and keyword arguments (raising `ArgumentError`
for hashes passed implicitly as keyword args). Ruby 3.2–3.4 also moved legacy
stdlib libraries to default/bundled gems and tightened `URI`, `File`, and
`frozen_string_literal` behavior. Upgrade hop by hop (`2.7 → 3.0 → 3.2 → 3.4`)
with deprecations enabled (`RUBYOPT=-W:deprecated`).

## When to Use

- `.ruby-version` or `Gemfile` pins Ruby `2.7` or an EOL `3.x` minor line.

## Pre-checks

- Run baseline tests with `RUBYOPT="-W:deprecated"` on Ruby `2.7` to surface keyword-argument warnings **before** jumping to `3.0`.
- Audit native C-extension gems for Ruby `3.4` compatibility.
- Create a migration branch and baseline tag.

## Risks

- Ruby `3.0` positional vs keyword argument separation breaks method calls passing a Hash without `**`.
- `File.exists?` and `Dir.exists?` were removed in Ruby `3.2` (use `exist?`).
- Default gems extracted in Ruby `3.4` (for example `csv`, `base64`, `bigdecimal`, `mutex_m`, `nkf`, `observer`) may require explicit entries in `Gemfile`.
- `URI.escape` / `URI.unescape` were removed in Ruby `3.0`.

## Migration Steps

1. Run the test suite on Ruby `2.7` with `RUBYOPT="-W:deprecated"` and fix every keyword-argument warning using `**kwargs` or explicit hash arguments.
   - Validation: Zero keyword-argument deprecation warnings remain on Ruby `2.7`.
   - Exit criteria: Code is Ruby 3.0 keyword-arg ready.
2. Hop to Ruby `3.0` → `3.2` (`File.exists?` → `File.exist?`, `Dir.exists?` → `Dir.exist?`), running the test suite and updating incompatible gems after each hop.
   - Validation: Test suite passes on Ruby `3.2`.
   - Exit criteria: Removed methods replaced cleanly.
3. Update `.ruby-version`, `Gemfile`, Docker, and CI to Ruby `3.4`, add any required extracted gems explicitly to `Gemfile`, and run the full suite.
   - Validation: `ruby -v` reports `3.4.x`; `bundle exec rspec` (or project test command) exits `0`.
   - Exit criteria: Full suite and staging smoke checks pass on Ruby `3.4`.

## Validation

- Confirm `ruby -v` reports `3.4.x`.
- Run `bundle exec rspec` (or `bundle exec rails test`) with deprecation warnings visible.

## Rollback

Revert the failing minor-hop commit (`.ruby-version`, `Gemfile`, `Gemfile.lock`).

## Research

- [Ruby Releases](https://www.ruby-lang.org/en/downloads/releases/) - checked 2026-12-30 (official Ruby release notes and maintenance status)
- [endoflife.date — Ruby](https://endoflife.date/ruby) - checked 2026-12-30 (Ruby `2.7`–`4.1` EOL schedule)
