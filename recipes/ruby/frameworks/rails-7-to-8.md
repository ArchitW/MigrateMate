---
id: rails-7-to-8
title: Upgrade Ruby on Rails 7.x to Rails 8.1
description: Upgrade Rails 7.2 to supported Rails 8.1 by clearing deprecations, reviewing load_defaults 8.0/8.1, and keeping optional Solid adapters separate.
ecosystem: ruby
category: framework
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - ruby
  - rails
  - framework
  - upgrade
source:
  name: rails
  versionRange: "7.x"
target:
  name: rails
  versionRange: "8.1"
applicability:
  files:
    - Gemfile
    - config/application.rb
  indicators:
    - "gem 'rails'"
    - 'gem "rails"'
validation:
  commands:
    - bundle exec rails test
rollback:
  strategy: Revert the load_defaults 8.x and Rails 8.1 Gemfile commits back to Rails 7.2.
relatedRecipes:
  - rails-6-to-7
  - ruby-2-7-to-3-4
---

# Upgrade Ruby on Rails 7.x to Rails 8.1

> **Lifecycle Note:** Rails `7.2` reached EOL `2026-08-09` and Rails `8.0` reaches EOL `2027-01-31`. Target **Rails `8.1`** (EOL **`2027-10-10`**).
> Source (checked 2026-12-30): [endoflife.date — Rails](https://endoflife.date/rails).

## Summary

Upgrade Rails `7.2 → 8.0 → 8.1` incrementally. Existing Redis/Sidekiq/Sprockets
apps do **not** have to adopt Rails 8's new defaults (Propshaft, Solid Queue,
Solid Cache, Kamal) in the same PR as the framework upgrade.

## When to Use

- `Gemfile` pins Rails `7.x`.

## Pre-checks

- Upgrade to latest `7.2.x` and clear all Rails `7.2` deprecation warnings.
- Confirm Ruby meets Rails `8.1` minimum requirements (see `ruby-2-7-to-3-4`).
- Audit third-party gems for Rails 8 compatibility.

## Risks

- Jumping straight to `config.load_defaults 8.0` / `8.1` mixes behavior changes with the gem upgrade.
- Combining Propshaft/Solid Queue adoption with the Rails 8 upgrade multiplies rollback surface.

## Migration Steps

1. Clear all deprecation warnings on `7.2.x`.
   - Validation: Test suite runs cleanly on `7.2.x`.
   - Exit criteria: Zero app deprecation warnings.
2. Bump `rails` to `8.1.x` via `bundle update rails` and run `bin/rails app:update` keeping `load_defaults 7.2` initially.
   - Validation: `bundle exec rails test` exits `0`.
   - Exit criteria: App boots cleanly on Rails `8.1`.
3. Enable `config.load_defaults 8.0` then `8.1` in separate follow-up commits; defer Propshaft/Solid Queue/Kamal migrations to separate PRs.
   - Validation: Full suite and staging smoke checks pass.
   - Exit criteria: Production runs cleanly on Rails `8.1`.

## Validation

- Run the full test suite and verify assets, background jobs, and database migrations in staging.

## Rollback

Revert the `load_defaults` or `rails` bump commit back to `7.2.x`.

## Research

- [Rails Guides — Upgrading Ruby on Rails](https://guides.rubyonrails.org/upgrading_ruby_on_rails.html) - checked 2026-12-30 (official Rails 7→8 upgrade steps)
- [endoflife.date — Rails](https://endoflife.date/rails) - checked 2026-12-30 (Rails `7.2`/`8.0`/`8.1` EOL schedule)
