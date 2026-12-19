import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import type { Ecosystem, RecipeRisk } from "./skillTypes.js";

const TEMPLATE_PATH = fileURLToPath(new URL("../../../../templates/skill.md", import.meta.url));

export const SKILL_CATEGORIES = [
  "runtime",
  "language",
  "framework",
  "library",
  "database",
  "testing",
  "build-tool",
  "module-system",
  "security",
  "ci-cd",
  "docker",
  "architecture",
  "practice",
  "general"
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

const CATEGORY_FOLDERS: Record<SkillCategory, string> = {
  runtime: "runtime",
  language: "language",
  framework: "framework",
  library: "libraries",
  database: "database",
  testing: "testing",
  "build-tool": "build-tools",
  "module-system": "module-system",
  security: "security",
  "ci-cd": "ci-cd",
  docker: "docker",
  architecture: "architecture",
  practice: "practices",
  general: "general"
};

export interface SkillTemplateInput {
  skillId: string;
  title: string;
  description: string;
  ecosystem: Ecosystem;
  category: SkillCategory;
  risk: RecipeRisk;
  dependency: string;
  versionRange: string;
  targetVersionRange: string;
  manifest: string;
  validationCommand: string;
}

/**
 * Returns the recipe folder for one skill category, for example "library" to
 * "libraries".
 */
export function categoryFolder(category: SkillCategory): string {
  return CATEGORY_FOLDERS[category];
}

/**
 * Returns the repository-relative path for a new skill Markdown file.
 */
export function buildSkillPath(ecosystem: Ecosystem, category: SkillCategory, skillId: string): string {
  return `recipes/${ecosystem}/${categoryFolder(category)}/${skillId}.md`;
}

/**
 * Returns the repository-relative path of the recipe index for one ecosystem.
 */
export function buildIndexPath(ecosystem: Ecosystem): string {
  return `recipes/${ecosystem}/index.json`;
}

/**
 * Converts a dependency name into a tag-safe slug, for example
 * "@scope/pkg" to "scope-pkg".
 */
export function slugifyDependency(dependency: string): string {
  return dependency
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Reads the first number from a version or version range, for example "^1.12.4"
 * to 1. Returns undefined when no number exists.
 */
export function parseMajorVersion(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const match = /(\d+)/.exec(value.replace(/^[\s^~>=<v]+/, ""));
  return match?.[1] ? Number.parseInt(match[1], 10) : undefined;
}

/**
 * Builds a default skill id from the dependency and version range.
 */
export function deriveSkillId(dependency: string, currentVersion: string, targetVersion?: string): string {
  const slug = slugifyDependency(dependency);
  const fromMajor = parseMajorVersion(currentVersion);
  const toMajor = parseMajorVersion(targetVersion);
  if (fromMajor !== undefined && toMajor !== undefined) {
    return `upgrade-${slug}-${fromMajor}-to-${toMajor}`;
  }
  if (toMajor !== undefined) {
    return `upgrade-${slug}-to-${toMajor}`;
  }
  return `migrate-${slug}`;
}

/**
 * Loads the universal skill template and replaces every placeholder token.
 */
export function renderSkillTemplate(input: SkillTemplateInput): string {
  let template: string;
  try {
    template = readFileSync(TEMPLATE_PATH, "utf8");
  } catch (error) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_TEMPLATE_MISSING,
      `The universal skill template could not be read at ${TEMPLATE_PATH}.`,
      { path: TEMPLATE_PATH, reason: error instanceof Error ? error.message : String(error) }
    );
  }
  const tokens: Record<string, string> = {
    skillId: input.skillId,
    title: input.title,
    description: input.description,
    ecosystem: input.ecosystem,
    category: input.category,
    risk: input.risk,
    dependency: input.dependency,
    dependencySlug: slugifyDependency(input.dependency),
    versionRange: input.versionRange,
    targetName: input.dependency,
    targetVersionRange: input.targetVersionRange,
    manifest: input.manifest,
    validationCommand: input.validationCommand
  };
  const rendered = template.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (match, key: string) => tokens[key] ?? match);
  if (/\{\{[a-zA-Z0-9_]+\}\}/.test(rendered)) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_TEMPLATE_MISSING,
      "The skill template contains an unknown placeholder token.",
      { templatePath: TEMPLATE_PATH }
    );
  }
  return rendered;
}
