# Recipes & Freshness Convention

This directory contains MigrateMate's bundled migration recipes and skills. Every Markdown recipe file is validated against `schemas/recipe.schema.json` and indexed in `recipes/<ecosystem>/index.json`.

## Freshness Metadata (`verifiedAt` and `freshness`)

Runtime recipes support two optional frontmatter fields to detect stale or end-of-life (EOL) guidance automatically:

```yaml
verifiedAt: "2026-12-30"
freshness:
  product: nodejs
  cycle: "24"
```

- `verifiedAt`: Quoted ISO date (`"YYYY-MM-DD"`) recording when a human last verified the recipe's `## Research` section against official sources. Always quote the value so YAML does not coerce it to a Date object.
- `freshness`: Mapping for the recipe's **target** runtime on [endoflife.date](https://endoflife.date):
  - `product`: API product name (for example `nodejs`, `php`).
  - `cycle`: Quoted target cycle identifier (for example `"24"`, `"8.3"`). Always quote numeric cycles so YAML keeps them as strings.

Recipes without `freshness` are skipped and counted as unmapped. Non-runtime recipes do not need `freshness`.

## Running Locally

Check all mapped recipes against live `endoflife.date` cycle data:

```bash
pnpm check:freshness
```

To fail with exit code `1` when any warning is reported (opt-in):

```bash
pnpm check:freshness -- --strict
```

## Warn-Only Rationale

`pnpm check:freshness` exits `0` by default (including on network failures and EOL warnings) so upstream API outages or legacy hop recipes (such as `node-12-to-18` and `node-14-to-20`) do not block unrelated pull requests. CI runs it in warn-only mode, emitting GitHub `::warning` annotations and appending a summary table to `GITHUB_STEP_SUMMARY`.

## Refreshing a Stale Recipe

1. Verify current release dates, EOL dates, and breaking changes from official documentation.
2. Update the recipe's `## Research` section with the real source URLs and new check date.
3. Update `verifiedAt` in frontmatter to match that same check date (quoted as `"YYYY-MM-DD"`).
4. Run `pnpm validate:recipes && pnpm validate:index && pnpm check:freshness`.
