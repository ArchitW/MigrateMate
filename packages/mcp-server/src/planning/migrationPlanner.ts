import path from "node:path";
import type { PackageManager, RepositoryAnalysis } from "../analyzers/types.js";
import type { RecipeDocument, RecipeIndexEntry } from "../recipes/recipeTypes.js";
import type {
  MigrationPlanOutput,
  MigrationPlanStep,
  MigrationPlanStepType,
  PainCategory,
  PlanRisk,
  PlannerInput
} from "./types.js";

const JS_SAFETY_BASELINE_RECIPE_IDS = [
  "add-characterization-tests",
  "known-issues-register",
  "migration-readiness-checklist"
];

const GENERAL_SAFETY_BASELINE_RECIPE_IDS = [
  "test-first-characterization",
  "spec-driven-planning",
  "verification-before-completion"
];

const STEP_ORDER: MigrationPlanStepType[] = [
  "practice",
  "testing",
  "runtime",
  "package-manager",
  "build-tools",
  "libraries",
  "frameworks",
  "module-system",
  "architecture",
  "shim-cleanup",
  "validation"
];

const STEP_TITLES: Record<MigrationPlanStepType, string> = {
  practice: "Prepare migration practices",
  testing: "Strengthen test coverage",
  runtime: "Upgrade runtime",
  "package-manager": "Clean up package manager",
  "build-tools": "Upgrade build tools",
  libraries: "Replace or upgrade libraries",
  frameworks: "Upgrade frameworks",
  "module-system": "Migrate module system",
  architecture: "Address architecture concerns",
  "shim-cleanup": "Post-migration shim and artifact cleanup",
  validation: "Final validation"
};

const STEP_ACTIONS: Record<MigrationPlanStepType, string[]> = {
  practice: [
    "Review the migration checklist.",
    "Document current behavior and known issues.",
    "Create a migration branch before changes."
  ],
  testing: [
    "Review existing test coverage.",
    "Add tests for critical flows.",
    "Run the test suite before and after changes."
  ],
  runtime: [
    "Update the local runtime version.",
    "Update the runtime version in the manifest and lockfile.",
    "Update the Docker base image.",
    "Update the CI runtime version.",
    "Reinstall dependencies.",
    "Run tests and build."
  ],
  "package-manager": ["Choose one package manager.", "Remove extra lockfiles.", "Regenerate the lockfile."],
  "build-tools": ["Update build tool dependencies.", "Update configuration files.", "Run the production build and tests."],
  libraries: [
    "Identify all usages of the dependency.",
    "Replace the dependency with the recommended alternative.",
    "Run tests for affected features."
  ],
  frameworks: [
    "Review breaking changes for the target version.",
    "Upgrade the framework and related packages.",
    "Run tests and manual smoke checks."
  ],
  "module-system": [
    "Check Node.js and tooling support for the module system.",
    "Convert module syntax incrementally.",
    "Run tests and build after conversion."
  ],
  architecture: ["Document the architecture change.", "Apply changes incrementally.", "Verify behavior with tests."],
  "shim-cleanup": [
    "Remove temporary compatibility shims, feature flags, and legacy wrapper entrypoints.",
    "Delete or quarantine dead backup files and redundant vendor directories.",
    "Verify no live callers reference removed legacy modules."
  ],
  validation: ["Run the full test suite.", "Run the build.", "Review migration checklist and known issues."]
};

const STEP_PAIN_CATEGORY: Record<MigrationPlanStepType, PainCategory> = {
  practice: "security",
  testing: "stability",
  runtime: "stability",
  "package-manager": "debt",
  "build-tools": "debt",
  libraries: "security",
  frameworks: "debt",
  "module-system": "debt",
  architecture: "debt",
  "shim-cleanup": "debt",
  validation: "stability"
};

function exitCriteriaForStep(type: MigrationPlanStepType, validation: string[]): string[] {
  const cmd = validation[0] ?? "project test suite";
  switch (type) {
    case "practice":
      return [`Targeted security or process risks show no regression in state.json.`, `Checks pass (${cmd}).`];
    case "testing":
      return [`Application test count increases over baseline.`, `Baseline tests pass (${cmd}).`];
    case "shim-cleanup":
      return [`Temporary shims and orphaned webroot clutter reach 0.`, `Validation checks pass (${cmd}).`];
    case "validation":
      return [`All prior tickets are done or explicitly documented.`, `Zero regressed code metrics remain.`];
    default:
      return [`Targeted migration recipes completed without behavioral regression.`, `Validation commands pass (${cmd}).`];
  }
}

const STEP_ROLLBACK: Record<MigrationPlanStepType, string> = {
  practice: "Remove generated migration documentation and test files if needed.",
  testing: "Revert added test files if they block migration work.",
  runtime: "Revert manifest, lockfile, Dockerfile, and CI runtime changes.",
  "package-manager": "Restore the previous lockfile and package manager configuration.",
  "build-tools": "Revert build tool dependency and configuration changes.",
  libraries: "Revert dependency and source changes for this step.",
  frameworks: "Revert framework dependency and configuration changes.",
  "module-system": "Revert module system configuration and syntax changes.",
  architecture: "Revert architecture changes made in this step.",
  "shim-cleanup": "Restore quarantined shim or archive from version control if a caller still depends on it.",
  validation: "Revert the migration branch if validation fails."
};

const CATEGORY_TO_STEP_TYPE: Record<string, MigrationPlanStepType> = {
  runtime: "runtime",
  testing: "testing",
  practice: "practice",
  "build-tool": "build-tools",
  library: "libraries",
  framework: "frameworks",
  "module-system": "module-system",
  architecture: "architecture",
  "ci-cd": "practice",
  docker: "practice",
  security: "practice",
  language: "runtime",
  database: "libraries",
  general: "practice"
};

const RISK_WEIGHT: Record<PlanRisk, number> = { low: 1, medium: 2, high: 3, critical: 4 };

const PRECONDITIONS = [
  "Create a migration branch.",
  "Confirm the application can run locally.",
  "Run existing tests and record baseline results.",
  "Create or update known issues register.",
  "Avoid mixing behavior changes with migration changes."
];

interface PlanRecipe {
  id: string;
  title: string;
  risk: PlanRisk;
  type: MigrationPlanStepType;
}

const PACKAGE_MANAGER_COMMANDS: Record<PackageManager, { test: string; build: string }> = {
  npm: { test: "npm test", build: "npm run build" },
  yarn: { test: "yarn test", build: "yarn build" },
  pnpm: { test: "pnpm test", build: "pnpm build" },
  bun: { test: "bun test", build: "bun run build" },
  pip: { test: "pytest", build: "python -m build" },
  poetry: { test: "poetry run pytest", build: "poetry build" },
  pipenv: { test: "pipenv run pytest", build: "python -m build" },
  uv: { test: "uv run pytest", build: "uv build" },
  composer: { test: "composer test", build: "composer validate" },
  maven: { test: "mvn test", build: "mvn package" },
  gradle: { test: "./gradlew test", build: "./gradlew build" },
  sbt: { test: "sbt test", build: "sbt compile" },
  leiningen: { test: "lein test", build: "lein uberjar" },
  nuget: { test: "dotnet test", build: "dotnet build" },
  bundler: { test: "bundle exec rspec", build: "bundle exec rake build" },
  go: { test: "go test ./...", build: "go build ./..." },
  cargo: { test: "cargo test", build: "cargo build" },
  unknown: { test: "npm test", build: "npm run build" }
};

function classifyRecommendation(id: string, title: string): MigrationPlanStepType {
  const text = `${id} ${title}`.toLowerCase();
  if (/(jest|vitest|mocha|coverage|characterization|test)/.test(text)) {
    return text.includes("characterization") ? "practice" : "testing";
  }
  if (/(security|injection|prepared-statement|password|hashing|auth|escaping|xss|hardening)/.test(text)) {
    return "practice";
  }
  if (/(webpack|vite|rollup|babel|esbuild|tsup|swc|typescript|composer|build)/.test(text)) {
    return "build-tools";
  }
  if (/(commonjs|esm|module-system)/.test(text)) {
    return "module-system";
  }
  if (/(react|next|vue|angular|svelte|framework)/.test(text)) {
    return "frameworks";
  }
  if (/(request|sass|axios|fetch|lodash|librar)/.test(text)) {
    return "libraries";
  }
  if (/(node|runtime|python|php|java|ruby|golang|rust|dotnet|language)/.test(text)) {
    return "runtime";
  }
  if (/(practice|checklist|register|branch|readiness|known-issues)/.test(text)) {
    return "practice";
  }
  return "practice";
}

function buildPlanRecipes(input: PlannerInput): PlanRecipe[] {
  if (input.selectedRecipes && input.selectedRecipes.length > 0) {
    return input.selectedRecipes.map((entry: RecipeIndexEntry) => ({
      id: entry.id,
      title: entry.title,
      risk: entry.risk as PlanRisk,
      type: CATEGORY_TO_STEP_TYPE[entry.category] ?? classifyRecommendation(entry.id, entry.title)
    }));
  }
  return input.recommendations.map((recommendation) => ({
    id: recommendation.recipeId,
    title: recommendation.title,
    risk: recommendation.risk as PlanRisk,
    type: classifyRecommendation(recommendation.recipeId, recommendation.title)
  }));
}

function findRecipeDocument(documents: RecipeDocument[] | undefined, recipeId: string): RecipeDocument | undefined {
  return documents?.find((document) => document.id === recipeId);
}

function validationCommandsFor(
  type: MigrationPlanStepType,
  recipes: PlanRecipe[],
  documents: RecipeDocument[] | undefined,
  packageManager: PackageManager
): string[] {
  const fromMetadata: string[] = [];
  for (const recipe of recipes) {
    const commands = findRecipeDocument(documents, recipe.id)?.frontmatter.validation;
    if (typeof commands === "object" && commands !== null && Array.isArray((commands as { commands?: unknown }).commands)) {
      for (const command of (commands as { commands: unknown[] }).commands) {
        if (typeof command === "string" && command.length > 0 && !fromMetadata.includes(command)) {
          fromMetadata.push(command);
        }
      }
    }
  }
  if (fromMetadata.length > 0) {
    return fromMetadata;
  }
  const commands = PACKAGE_MANAGER_COMMANDS[packageManager];
  const testCommand = commands.test;
  const buildCommand = commands.build;
  if (type === "runtime" || type === "build-tools" || type === "module-system" || type === "validation") {
    return [testCommand, buildCommand];
  }
  return [testCommand];
}

function rollbackFor(type: MigrationPlanStepType, recipes: PlanRecipe[], documents: RecipeDocument[] | undefined): string {
  const fromMetadata: string[] = [];
  for (const recipe of recipes) {
    const rollback = findRecipeDocument(documents, recipe.id)?.frontmatter.rollback;
    const strategy =
      typeof rollback === "object" && rollback !== null
        ? (rollback as { strategy?: unknown }).strategy
        : undefined;
    if (typeof strategy === "string" && strategy.length > 0 && !fromMetadata.includes(strategy)) {
      fromMetadata.push(strategy);
    }
  }
  if (fromMetadata.length > 0) {
    return fromMetadata.join(" ");
  }
  return STEP_ROLLBACK[type];
}

/**
 * Generates a conservative, ordered migration plan from repository analysis
 * and recommendations or selected recipes.
 */
export async function generateMigrationPlan(input: PlannerInput): Promise<MigrationPlanOutput> {
  const { analysis } = input;
  const documents = input.recipeDocuments;
  const weakTests = analysis.testing.confidence === "none" || analysis.testing.confidence === "low";
  const preconditions = [...PRECONDITIONS];
  const steps: MigrationPlanStep[] = [];
  const allRecipes = buildPlanRecipes(input);

  const baselineIds =
    analysis.ecosystem === "javascript" || analysis.ecosystems.includes("javascript")
      ? JS_SAFETY_BASELINE_RECIPE_IDS
      : GENERAL_SAFETY_BASELINE_RECIPE_IDS;

  if (weakTests) {
    const baselineValidation = validationCommandsFor("practice", [], documents, analysis.packageManager);
    steps.push({
      order: 1,
      title: "Create migration safety baseline",
      type: "practice",
      risk: "low",
      painCategory: "stability",
      recipeIds: [...baselineIds],
      actions: [
        "Identify critical user flows.",
        "Add characterization tests around current behavior.",
        "Document known bugs separately from migration regressions."
      ],
      validation: baselineValidation,
      exitCriteria: [
        "At least one automated characterization or unit test file exists.",
        "Baseline test suite executes cleanly without modifying production behavior."
      ],
      rollback: STEP_ROLLBACK.practice
    });
  }

  const remaining = weakTests
    ? allRecipes.filter((recipe) => !baselineIds.includes(recipe.id))
    : allRecipes;

  const grouped = new Map<MigrationPlanStepType, PlanRecipe[]>();
  for (const recipe of remaining) {
    const list = grouped.get(recipe.type) ?? [];
    list.push(recipe);
    grouped.set(recipe.type, list);
  }

  for (const type of STEP_ORDER) {
    const recipes = grouped.get(type);
    if (!recipes || recipes.length === 0) {
      continue;
    }
    const risk = recipes.reduce<PlanRisk>(
      (current, recipe) => (RISK_WEIGHT[recipe.risk] > RISK_WEIGHT[current] ? recipe.risk : current),
      "low"
    );
    const validation = validationCommandsFor(type, recipes, documents, analysis.packageManager);
    steps.push({
      order: steps.length + 1,
      title: STEP_TITLES[type],
      type,
      risk,
      painCategory: STEP_PAIN_CATEGORY[type],
      recipeIds: recipes.map((recipe) => recipe.id),
      actions: [...STEP_ACTIONS[type]],
      validation,
      exitCriteria: exitCriteriaForStep(type, validation),
      rollback: rollbackFor(type, recipes, documents)
    });
  }

  const hasMigrationSteps = steps.some(
    (step) => step.type !== "practice" && step.type !== "testing" && step.type !== "validation"
  );
  if (hasMigrationSteps && !steps.some((step) => step.type === "shim-cleanup")) {
    const cleanupValidation = validationCommandsFor("shim-cleanup", [], documents, analysis.packageManager);
    steps.push({
      order: steps.length + 1,
      title: STEP_TITLES["shim-cleanup"],
      type: "shim-cleanup",
      risk: "low",
      painCategory: "debt",
      recipeIds: [],
      actions: [...STEP_ACTIONS["shim-cleanup"]],
      validation: cleanupValidation,
      exitCriteria: exitCriteriaForStep("shim-cleanup", cleanupValidation),
      rollback: STEP_ROLLBACK["shim-cleanup"]
    });
  }

  if (steps.length === 0) {
    const assessValidation = validationCommandsFor("validation", [], documents, analysis.packageManager);
    steps.push({
      order: 1,
      title: "Baseline repository assessment",
      type: "practice",
      risk: analysis.summary.overallRisk,
      painCategory: "debt",
      recipeIds: [],
      actions: [
        "Verify local build and baseline tests pass on a migration branch.",
        "Review detected dependencies and scaffold skills for missing migration recipes.",
        "Record current behavior and known issues before making changes."
      ],
      validation: assessValidation,
      exitCriteria: ["Repository baseline report and initial ticket inventory are reviewed."],
      rollback: STEP_ROLLBACK.practice
    });
  } else {
    const finalValidation = validationCommandsFor("validation", [], documents, analysis.packageManager);
    steps.push({
      order: steps.length + 1,
      title: STEP_TITLES.validation,
      type: "validation",
      risk: "low",
      painCategory: "stability",
      recipeIds: [],
      actions: [...STEP_ACTIONS.validation],
      validation: finalValidation,
      exitCriteria: exitCriteriaForStep("validation", finalValidation),
      rollback: STEP_ROLLBACK.validation
    });
  }

  const repoName = analysis.projectName ?? analysis.packageJson?.name ?? path.basename(analysis.repoPath);
  const baseStrategy = weakTests
    ? "Establish test baseline first, then migrate runtime and deprecated dependencies incrementally."
    : "Migrate runtime and dependencies incrementally with validation after each step.";
  const strategy = input.target ? `${baseStrategy} Target: ${input.target}.` : baseStrategy;

  return {
    repoPath: analysis.repoPath,
    title: `Migration Plan for ${repoName}`,
    overallRisk: analysis.summary.overallRisk,
    strategy,
    preconditions,
    steps
  };
}
