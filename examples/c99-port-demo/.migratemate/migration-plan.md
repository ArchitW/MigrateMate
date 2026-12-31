# Migration Plan

Migration Plan for textstats-rust

- Repository: `<REPO_ROOT>`
- Overall risk: medium

## Strategy

Migrate runtime and dependencies incrementally with validation after each step.

## Preconditions

- Create a migration branch.
- Confirm the application can run locally.
- Run existing tests and record baseline results.
- Create or update known issues register.
- Avoid mixing behavior changes with migration changes.

## Steps

### Step 1: Upgrade runtime

- Type: runtime
- Priority risk: high
- Recipes: `c99-to-rust`

#### Risk

high

#### Actions

- Update the local runtime version.
- Update the runtime version in the manifest and lockfile.
- Update the Docker base image.
- Update the CI runtime version.
- Reinstall dependencies.
- Run tests and build.

#### Validation

- `cargo test`
- `cargo build`

#### Exit Criteria

- Targeted migration recipes completed without behavioral regression.
- Validation commands pass (cargo test).

#### Rollback

Revert manifest, lockfile, Dockerfile, and CI runtime changes.

### Step 2: Upgrade build tools

- Type: build-tools
- Priority risk: medium
- Recipes: `autotools-make-to-cmake`

#### Risk

medium

#### Actions

- Update build tool dependencies.
- Update configuration files.
- Run the production build and tests.

#### Validation

- `cargo test`
- `cargo build`

#### Exit Criteria

- Targeted migration recipes completed without behavioral regression.
- Validation commands pass (cargo test).

#### Rollback

Revert build tool dependency and configuration changes.

### Step 3: Post-migration shim and artifact cleanup

- Type: shim-cleanup
- Priority risk: low

#### Risk

low

#### Actions

- Remove temporary compatibility shims, feature flags, and legacy wrapper entrypoints.
- Delete or quarantine dead backup files and redundant vendor directories.
- Verify no live callers reference removed legacy modules.

#### Validation

- `cargo test`

#### Exit Criteria

- Temporary shims and orphaned webroot clutter reach 0.
- Validation checks pass (cargo test).

#### Rollback

Restore quarantined shim or archive from version control if a caller still depends on it.

### Step 4: Final validation

- Type: validation
- Priority risk: low

#### Risk

low

#### Actions

- Run the full test suite.
- Run the build.
- Review migration checklist and known issues.

#### Validation

- `cargo test`
- `cargo build`

#### Exit Criteria

- All prior tickets are done or explicitly documented.
- Zero regressed code metrics remain.

#### Rollback

Revert the migration branch if validation fails.
