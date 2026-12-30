import matter from "gray-matter";
import { analyzeRepository } from "../analyzers/analyzeRepository.js";
import type { Ecosystem } from "../ecosystems.js";
import { createEmptyIndex, loadRecipeIndex } from "../recipes/recipeIndex.js";
import { RecipeCache } from "../recipes/recipeCache.js";
import type { RecipeSource } from "../recipes/recipeSource.js";
import type { RecipeIndex, RecipeIndexEntry } from "../recipes/recipeTypes.js";
import { buildIndexEntry } from "../skills/skillValidation.js";
import { buildIndexPath, buildSkillPath, deriveSkillId, renderSkillTemplate } from "../skills/skillTemplate.js";
import { ERROR_CODES, isMigrateMateError, MigrateMateError } from "../utils/errors.js";
import { handleRefreshRecipes } from "./refreshRecipes.js";
import type { ScaffoldSkillInput } from "./schemas.js";

export interface ScaffoldSkillResearch {
  required: true;
  instructions: string[];
  suggestedQueries: string[];
}

export interface ScaffoldSkillOutput {
  skillId: string;
  recipePath: string;
  indexPath: string;
  skillMarkdown: string;
  indexEntry: RecipeIndexEntry;
  research: ScaffoldSkillResearch;
  nextSteps: string[];
}

export interface ScaffoldSkillDeps {
  analyze?: typeof analyzeRepository;
  cache?: RecipeCache;
  source?: RecipeSource;
}

const ECOSYSTEM_MANIFESTS: Record<Ecosystem, string[]> = {
  javascript: ["package.json"],
  typescript: ["package.json", "tsconfig.json"],
  python: ["pyproject.toml", "requirements.txt", "Pipfile"],
  java: ["pom.xml", "build.gradle", "build.gradle.kts"],
  php: ["composer.json"],
  dotnet: [".csproj"],
  ruby: ["Gemfile"],
  go: ["go.mod"],
  rust: ["Cargo.toml"],
  c: ["CMakeLists.txt", "Makefile", "configure.ac"],
  cpp: ["CMakeLists.txt", "Makefile", "conanfile.txt"],
  perl: ["cpanfile", "Makefile.PL", "Build.PL"],
  swift: ["Package.swift", "Podfile"],
  dart: ["pubspec.yaml"],
  database: ["package.json"],
  general: ["package.json"]
};

const ECOSYSTEM_TEST_COMMANDS: Record<Ecosystem, string> = {
  javascript: "npm test",
  typescript: "npm test",
  python: "pytest",
  java: "mvn test",
  php: "composer test",
  dotnet: "dotnet test",
  ruby: "bundle exec rspec",
  go: "go test ./...",
  rust: "cargo test",
  c: "ctest --test-dir build",
  cpp: "ctest --test-dir build",
  perl: "prove -l t",
  swift: "swift test",
  dart: "dart test",
  database: "sqlfluff lint",
  general: "npm test"
};

function defaultManifestFor(ecosystem: Ecosystem, manifests: string[] | undefined): string {
  const candidates = ECOSYSTEM_MANIFESTS[ecosystem];
  const found = (manifests ?? []).find((manifest) =>
    candidates.some((candidate) => manifest === candidate || manifest.endsWith(candidate))
  );
  return found ?? candidates[0] ?? "package.json";
}

const RESEARCH_INSTRUCTIONS = [
  "Do live research before you write the skill. Do not answer from your own memory or training data.",
  "Use web search and read official documentation, release notes, and migration guides for the current version and the target version.",
  "Record each source URL and the date you checked it in the '## Research' section. submit_skill_pr rejects a skill that has no real source URL or no check date.",
  "Remove the placeholder guidance comments and write concrete steps that match the repository."
];

/**
 * Creates a draft skill from the universal template for a repository
 * dependency that has no skill yet. It writes no files. The tool result
 * instructs the agent to do live research and then call submit_skill_pr.
 */
export async function handleScaffoldSkill(
  input: ScaffoldSkillInput,
  deps: ScaffoldSkillDeps = {}
): Promise<ScaffoldSkillOutput> {
  const cache = deps.cache ?? new RecipeCache();
  const analyze = deps.analyze ?? analyzeRepository;
  const analysis = await analyze(input.repoPath);
  const ecosystem: Ecosystem = input.ecosystem ?? analysis.ecosystem;

  const findDependency = (deps: Record<string, string>): string | undefined => {
    if (Object.prototype.hasOwnProperty.call(deps, input.dependency)) {
      return input.dependency;
    }
    const lower = input.dependency.toLowerCase();
    return Object.keys(deps).find((name) => name.toLowerCase() === lower);
  };
  const dependencyKey = findDependency(analysis.dependencies) ?? findDependency(analysis.devDependencies);
  if (!dependencyKey) {
    throw new MigrateMateError(
      ERROR_CODES.DEPENDENCY_NOT_FOUND,
      `Dependency "${input.dependency}" was not found in the repository manifest dependencies.`,
      { dependency: input.dependency, repoPath: analysis.repoPath }
    );
  }
  const currentVersion =
    (Object.prototype.hasOwnProperty.call(analysis.dependencies, dependencyKey)
      ? analysis.dependencies[dependencyKey]
      : analysis.devDependencies[dependencyKey]) ?? "*";

  let index: RecipeIndex;
  try {
    index = await loadRecipeIndex(ecosystem, cache);
  } catch (error) {
    if (isMigrateMateError(error) && error.code === ERROR_CODES.RECIPE_INDEX_NOT_FOUND) {
      try {
        await handleRefreshRecipes({ ecosystem, force: false }, { cache, source: deps.source });
        index = await loadRecipeIndex(ecosystem, cache);
      } catch {
        index = createEmptyIndex(ecosystem);
      }
    } else {
      throw error;
    }
  }

  const skillId = input.skillId ?? deriveSkillId(input.dependency, currentVersion, input.targetVersion);
  const existing = index.recipes.find((entry) => entry.id === skillId);
  if (existing) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_EXISTS,
      `Skill "${skillId}" already exists in the ${ecosystem} index at ${existing.path}. Choose another skillId.`,
      { skillId, existingPath: existing.path }
    );
  }

  const title = input.targetVersion
    ? `Upgrade ${input.dependency} from ${currentVersion} to ${input.targetVersion}`
    : `Upgrade ${input.dependency} from ${currentVersion}`;
  const description = `Safely migrate a ${ecosystem} project that uses ${input.dependency} at version ${currentVersion}.`;
  const targetVersionRange = input.targetVersion ?? "latest";
  const validationCommand =
    ecosystem === "java" && analysis.packageManager === "gradle" ? "./gradlew test" : ECOSYSTEM_TEST_COMMANDS[ecosystem];
  const skillMarkdown = renderSkillTemplate({
    skillId,
    title,
    description,
    ecosystem,
    category: input.category,
    risk: input.risk,
    dependency: input.dependency,
    versionRange: currentVersion,
    targetVersionRange,
    manifest: defaultManifestFor(ecosystem, analysis.manifests),
    validationCommand
  });
  const recipePath = buildSkillPath(ecosystem, input.category, skillId);
  const indexPath = buildIndexPath(ecosystem);
  const parsed = matter(skillMarkdown);
  const indexEntry = buildIndexEntry(parsed.data as Record<string, unknown>, recipePath);

  const cleanVersion = currentVersion.replace(/^[=~^<>]+/, "").trim();
  const versionQueryPrefix = currentVersion === "*" || cleanVersion.length === 0 ? input.dependency : `${input.dependency} ${cleanVersion}`;
  const suggestedQueries = [
    `${versionQueryPrefix} official documentation`,
    `${versionQueryPrefix} to ${targetVersionRange} migration guide`,
    `${input.dependency} breaking changes release notes`
  ];

  return {
    skillId,
    recipePath,
    indexPath,
    skillMarkdown,
    indexEntry,
    research: {
      required: true,
      instructions: RESEARCH_INSTRUCTIONS,
      suggestedQueries
    },
    nextSteps: [
      "Do live research with web search and official sources. Do not write from memory.",
      `Fill every section of skillMarkdown. Record at least one real source URL and a check date in the '## Research' section.`,
      "Call submit_skill_pr with skillMarkdown. The first call returns a summary only. Show the summary to the user and ask for consent.",
      "Call submit_skill_pr again with confirmed: true only after the user agrees. That call pushes a branch and creates the pull request."
    ]
  };
}
