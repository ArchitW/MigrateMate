---
id: rails-6-to-7
title: Upgrade Ruby on Rails 6.x to Rails 7.x
description: Upgrade Rails 6.1 to Rails 7.x using app:update incrementally, resolving Zeitwerk autoloading, asset pipeline, and load_defaults changes.
ecosystem: ruby
category: framework
risk: high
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
  versionRange: "6.x"
target:
  name: rails
  versionRange: "7.x"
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
  strategy: Revert the Gemfile/lockfile and config/application.rb load_defaults commits back to Rails 6.1.
relatedRecipes:
  - ruby-2-7-to-3-4
  - rails-7-to-8
---

# Upgrade Ruby on Rails 6.x to Rails 7.x

> **Lifecycle Note:** Rails `6.1` reached EOL `2024-10-01` and Rails `7.2` reached EOL `2026-08-09`. Continue to **Rails `8.1`** via [`rails-7-to-8`](rails-7-to-8.md) (`2027-10-10`).
> Source (checked 2026-12-30): [endoflife.date — Rails](https://endoflife.date/rails).

## Summary

Rails `7.0` drops the `classic` autoloader completely (requiring **Zeitwerk**),
switches default JS/CSS options (while still supporting existing Webpacker/Sprockets
during transition), and updates `load_defaults`. Always reach latest `6.1.x` and
clear deprecation warnings first, then run `bin/rails app:update` in a separate
commit.

## When to Use

- `Gemfile` depends on `rails` `6.x`.

## Pre-checks

- Upgrade to latest Rails `6.1.x` with passing tests and zero unhandled deprecation warnings.
- Confirm Ruby meets Rails `7.x` requirements (pair with `ruby-2-7-to-3-4`).
- Audit third-party gems for Rails 7 compatibility.

## Risks

- Classic autoloader removal breaks apps with mismatched file/constant naming (`bin/rails zeitwerk:check`).
- Turning on `config.load_defaults 7.0` simultaneously with the gem bump mixes behavior changes with dependency upgrades.

## Migration Steps

1. Run `bin/rails zeitwerk:check` on Rails `6.1.x` and fix autoload naming mismatches before upgrading.
   - Validation: `bin/rails zeitwerk:check` prints `All is good!`.
   - Exit criteria: Zero classic autoloader blockers remain.
2. Bump `rails` to `7.x` in `Gemfile`, run `bundle update rails`, and execute `bin/rails app:update` carefully (keeping `load_defaults 6.1` initially).
   - Validation: `bundle exec rails test` (or `rspec`) passes on Rails `7.x`.
   - Exit criteria: App boots and passes tests on Rails `7.x`.
3. Enable `config.load_defaults 7.0` (then `7.1`/`7.2`) in a **separate commit** and address each changed default explicitly.
   - Validation: Full suite and staging smoke checks pass.
   - Exit criteria: Ready to continue via `rails-7-to-8`.

## Validation

- Run `bundle exec rails zeitwerk:check` and the full test suite.
- Verify asset compilation, auth/CSRF, and ActiveRecord migrations in staging.

## Rollback

Revert the `load_defaults` commit first, or the `rails` bump commit back to `6.1.x`.

## Research

- [Rails Guides — Upgrading Ruby on Rails](https://guides.rubyonrails.org/upgrading_ruby_on_rails.html) - checked 2026-12-30 (official Rails 6→7 upgrade steps)
- [endoflife.date — Rails](https://endoflife.date/rails) - checked 2026-12-30 (Rails `6.1`/`7.2`/`8.1` EOL schedule)
