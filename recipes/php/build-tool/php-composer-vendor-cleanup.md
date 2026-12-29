---
id: php-composer-vendor-cleanup
title: Consolidate Composer Dependencies and Clean Vendored Copies
description: Remove duplicated vendor archives, stale mailer copies, debug error logs, and backup PHP files in favor of managed Composer dependencies.
ecosystem: php
category: build-tool
risk: medium
status: stable
requiresTests: false
tags:
  - php
  - composer
  - cleanup
applicability:
  files:
    - composer.json
  indicators:
    - php
    - composer
validation:
  commands:
    - composer validate --no-check-all
rollback:
  strategy: Restore quarantined vendor or backup copies from version control or offline archive if a legacy include still references old paths.
relatedRecipes:
  - php-legacy-to-8x-runtime
  - code-simplification-and-cleanup
---

# Consolidate Composer Dependencies and Clean Vendored Copies

## Summary

Replace duplicated vendored library folders (`vendor_old/`, multiple `PHPMailer/`/`mailer/` copies, `vendor.zip`) and stale webroot backup files with clean Composer dependency management.

## When to Use

- Legacy PHP repositories tracking `vendor/`, `vendor_old/`, duplicate library directories, `*.zip` archives, or large `error_log` files in webroot.

## Steps

1. Inventory all `require` / `include` references pointing to `mailer/`, `PHPMailer/`, `vendor/`, or backup `.php` files (`*_.php`, `1.php`).
2. Align `composer.json` name, PHP platform constraint, and required packages (including `phpmailer/phpmailer` instead of duplicate copies).
3. Consolidate mail and utility includes onto Composer's single `vendor/autoload.php`.
4. Move or remove `vendor_old/`, `vendor.zip`, large `error_log` dumps, and verified dead backup files outside public webroot.

## Validation

Confirm `composer validate` succeeds cleanly and no edited `.php` file references removed duplicate directories.

## Rollback

Keep a list of moved/removed archive files so any hidden legacy entry script path can be restored selectively.
