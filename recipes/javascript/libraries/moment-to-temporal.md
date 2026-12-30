---
id: moment-to-temporal
title: Migrate moment.js to Temporal
description: Replace maintenance-mode moment.js with TC39 Temporal, using date-fns or native Date as fallbacks for older browsers and runtimes.
ecosystem: javascript
category: library
risk: medium
status: stable
requiresTests: true
verifiedAt: "2026-12-30"
tags:
  - moment
  - temporal
  - dates
  - date-fns
  - migration
source:
  name: moment
  versionRange: "*"
target:
  name: temporal
  versionRange: stage-4
applicability:
  files:
    - package.json
  packageDependencies:
    - moment
    - moment-timezone
  indicators:
    - "moment("
    - "require('moment')"
    - 'from "moment"'
validation:
  commands:
    - npm test
    - npm run build
rollback:
  strategy: Restore moment in package.json, regenerate the lockfile, and revert date-helper and call-site commits.
relatedRecipes:
  - add-characterization-tests
  - node-20-to-24
---

# Migrate `moment.js` to `Temporal`

## Summary

`moment.js` has been in official maintenance mode since September 2020 and is
mutable and non-tree-shakeable. TC39 `Temporal` reached Stage 4 in March 2026
and provides immutable, time-zone-aware date/time types (`PlainDate`,
`PlainDateTime`, `ZonedDateTime`, `Instant`). **Browser/runtime compatibility
caveat:** native `Temporal` shipped in Firefox 139, Chrome/Edge 144, Node.js
26+, and Safari 27.3 (December 2026), but older Safari versions (`<= 27.2`),
older iOS WebViews, and Node.js `< 26` (unflagged) still lack native support.
Use `date-fns` (or native `Date` / `Intl.DateTimeFormat` for simple cases) or
`@js-temporal/polyfill` when targeting those environments.

## When to Use

- `package.json` depends on `moment` or `moment-timezone`.
- You want immutable date arithmetic, explicit IANA time zones, or smaller client bundles.
- Your browser/runtime support matrix has been checked against `Temporal` availability (especially Safari `<= 27.2`, iOS WebViews, and Node.js `< 26`).

## Pre-checks

- Audit all `moment` and `moment-timezone` imports, locales, custom format tokens, and parsing patterns.
- Check target browsers and Node.js versions against `Temporal` support on MDN / Can I Use.
- Decide the fallback path for environments without native `Temporal`: `date-fns` (recommended fallback for broad browser compatibility), native `Date` + `Intl.DateTimeFormat` (simple timestamps/formatting), or `@js-temporal/polyfill`.
- Capture characterization tests for DST transitions, leap years, time-zone conversions, and locale formatting.
- Create a migration branch and tag the current baseline.

## Risks

- **Safari and older runtime gap:** users on Safari `<= 27.2`, older iOS WebViews, or Node.js `< 26` will throw `ReferenceError: Temporal is not defined` without a polyfill or fallback (`date-fns` / `Date`).
- `moment` objects are mutable (`m.add(1, 'day')` mutates in place), whereas `Temporal` and `date-fns` return new values; silently ignoring return values drops date arithmetic.
- Custom `moment` format tokens (`YYYY-MM-DD`, `Do`, `A`) do not translate directly to `Intl.DateTimeFormat` or `Temporal.toString()`.
- Ambiguous string parsing in `moment(str)` differs from strict ISO parsing in `Temporal`.

## Migration Steps

1. Create a migration branch and tag the current `moment` baseline.
   - Validation: `git status` shows a clean branch and tag exists.
   - Exit criteria: Rollback point is recorded before date-handling edits.
2. Add characterization tests covering DST boundaries, UTC/local conversions, invalid inputs, and locale formatting.
   - Validation: `npm test` passes on the current `moment` implementation.
   - Exit criteria: Existing date semantics are pinned by tests.
3. Choose the runtime compatibility path: native `Temporal` (only if all targets are Node.js 26+ / Chrome 144+ / Firefox 139+ / Safari 27.3+), `@js-temporal/polyfill` for mixed targets, or `date-fns` (or native `Date` + `Intl.DateTimeFormat` for simple formatting) as the browser fallback path.
   - Validation: Target matrix and fallback choice are verified against Can I Use and MDN compatibility data.
   - Exit criteria: Chosen API works in every supported browser and Node.js runtime.
4. Create a small date-utility module encapsulating parsing, arithmetic, comparison, and formatting behind your team's API.
   - Validation: Unit tests for the utility pass across all tested time zones.
   - Exit criteria: New code no longer imports `moment` directly.
5. Migrate call sites module by module, mapping date-only values to `Temporal.PlainDate`, local date-times to `Temporal.PlainDateTime`, time-zone-aware instants to `Temporal.ZonedDateTime`, and UTC timestamps to `Temporal.Instant` (or the equivalent `date-fns` / `Date` helper). Always capture returned immutable values.
   - Validation: `npm test` passes after each migrated module.
   - Exit criteria: Zero mutations assume in-place date updates.
6. Replace `moment.format(...)` calls with `Intl.DateTimeFormat`, ISO `toString()`, or `date-fns` formatters matching the characterization tests.
   - Validation: Formatting snapshot/assertion tests match baseline output.
   - Exit criteria: All user-facing date strings match expected locales and time zones.
7. Remove `moment` and `moment-timezone` from `package.json`, regenerate the lockfile, and verify bundle output.
   - Validation: `npm ls moment` returns empty and `npm run build` succeeds.
   - Exit criteria: No `moment` imports remain in source files or built bundles.

## Validation

- Run `npm test` with `TZ=UTC` and at least one DST-observing time zone (for example `TZ=America/New_York`).
- Run `npm run build` and check bundle size delta.
- Verify behavior in older Safari / Node.js runtimes if using `@js-temporal/polyfill` or the `date-fns` / `Date` fallback.
- Confirm `npm ls moment` returns empty.

## Rollback

Revert the commits modifying `package.json`, the lockfile, and migrated date
call sites. Restore `moment` and `moment-timezone` and re-run timezone tests
on the baseline commit while keeping newly added characterization tests.

## Research

- [Moment.js Documentation](https://momentjs.com/docs/) - checked 2026-12-30 (official project status and maintenance mode since September 2020)
- [TC39 Temporal Proposal](https://tc39.es/proposal-temporal/) - checked 2026-12-30 (official specification, Stage 4)
- [MDN — Temporal](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Temporal) - checked 2026-12-30 (API reference and browser/runtime compatibility)
- [Can I Use — Temporal](https://caniuse.com/temporal) - checked 2026-12-30 (browser support matrix including Safari 27.3 rollout and older Safari gaps)
- [Temporal Polyfill (`@js-temporal/polyfill`)](https://github.com/js-temporal/temporal-polyfill) - checked 2026-12-30 (polyfill option for runtimes without native Temporal)
- [date-fns Documentation](https://date-fns.org/) - checked 2026-12-30 (tree-shakeable fallback library for broad browser support)
