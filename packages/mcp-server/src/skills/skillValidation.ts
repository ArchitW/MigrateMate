import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import type { ValidateFunction } from "ajv";
import matter from "gray-matter";
import type { RecipeIndexEntry } from "../recipes/recipeTypes.js";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { categoryFolder, type SkillCategory } from "./skillTemplate.js";

const RECIPE_SCHEMA_PATH = fileURLToPath(new URL("../../../../schemas/recipe.schema.json", import.meta.url));

let cachedRecipeValidator: ValidateFunction | undefined;

function getRecipeValidator(): ValidateFunction {
  if (cachedRecipeValidator) {
    return cachedRecipeValidator;
  }
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const schema = JSON.parse(readFileSync(RECIPE_SCHEMA_PATH, "utf8")) as object;
  cachedRecipeValidator = ajv.compile(schema);
  return cachedRecipeValidator;
}

export interface ValidatedSkill {
  frontmatter: Record<string, unknown>;
  content: string;
}

function parseSkillMarkdown(markdown: string): matter.GrayMatterFile<string> {
  try {
    return matter(markdown);
  } catch (error) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_INVALID,
      `The skill Markdown could not be parsed: ${error instanceof Error ? error.message : "unknown error"}.`,
      {}
    );
  }
}

/**
 * Checks that a skill has a "## Research" section with at least one real
 * source URL and a check date (YYYY-MM-DD). This enforces live research.
 */
export function assertLiveResearch(content: string): void {
  const heading = /^##[ \t]+Research[ \t]*$/im.exec(content);
  if (!heading) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_RESEARCH_REQUIRED,
      "The skill must contain a '## Research' section. Do live research, then list each source URL and the date you checked it.",
      {}
    );
  }
  const afterHeading = content.slice(heading.index + heading[0].length);
  const nextHeading = /^##[ \t]+/m.exec(afterHeading);
  const section = nextHeading ? afterHeading.slice(0, nextHeading.index) : afterHeading;
  const urls = (section.match(/https:\/\/[^\s)\]>"']+/g) ?? []).filter(
    (url) => !/example\.com/i.test(url)
  );
  if (urls.length === 0) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_RESEARCH_REQUIRED,
      "The '## Research' section must list at least one real source URL (https://...). Do live web research. Do not write the skill from memory.",
      {}
    );
  }
  if (!/\b\d{4}-\d{2}-\d{2}\b/.test(section)) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_RESEARCH_REQUIRED,
      "The '## Research' section must include the date you checked each source in YYYY-MM-DD format.",
      {}
    );
  }
}

/**
 * Parses and validates a skill Markdown file. Checks frontmatter against
 * schemas/recipe.schema.json, the body length, remaining template placeholders,
 * and the live research section.
 */
export function validateSkillMarkdown(markdown: string): ValidatedSkill {
  const parsed = parseSkillMarkdown(markdown);
  const frontmatter = parsed.data as Record<string, unknown>;
  const validate = getRecipeValidator();
  if (!validate(frontmatter)) {
    const issues = (validate.errors ?? []).map((error) => ({
      path: error.instancePath || "/",
      message: error.message ?? "is invalid"
    }));
    throw new MigrateMateError(
      ERROR_CODES.SKILL_INVALID,
      "The skill frontmatter does not match schemas/recipe.schema.json.",
      { issues }
    );
  }
  if (frontmatter.ecosystem !== "javascript") {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_INVALID,
      `This MCP server accepts skills for ecosystem "javascript" only. Received "${String(frontmatter.ecosystem)}".`,
      { ecosystem: frontmatter.ecosystem }
    );
  }
  if (/\{\{[a-zA-Z0-9_]+\}\}/.test(markdown)) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_INVALID,
      "The skill still contains template placeholders ({{...}}). Fill in every placeholder before you submit.",
      {}
    );
  }
  if (parsed.content.trim().length < 50) {
    throw new MigrateMateError(
      ERROR_CODES.SKILL_INVALID,
      "The skill Markdown body is too short. Add complete instructions.",
      { length: parsed.content.trim().length }
    );
  }
  assertLiveResearch(parsed.content);
  return { frontmatter, content: parsed.content };
}

/**
 * Builds a recipe index entry from validated skill frontmatter and the
 * repository-relative skill path.
 */
export function buildIndexEntry(frontmatter: Record<string, unknown>, skillPath: string): RecipeIndexEntry {
  const entry: RecipeIndexEntry = {
    id: frontmatter.id as string,
    title: frontmatter.title as string,
    description: frontmatter.description as string,
    path: skillPath,
    category: frontmatter.category as SkillCategory,
    risk: frontmatter.risk as RecipeIndexEntry["risk"],
    status: frontmatter.status as RecipeIndexEntry["status"],
    requiresTests: frontmatter.requiresTests as boolean,
    tags: frontmatter.tags as string[]
  };
  if (frontmatter.source) {
    entry.source = frontmatter.source as RecipeIndexEntry["source"];
  }
  if (frontmatter.target) {
    entry.target = frontmatter.target as RecipeIndexEntry["target"];
  }
  if (frontmatter.applicability) {
    entry.applicability = frontmatter.applicability as RecipeIndexEntry["applicability"];
  }
  if (Array.isArray(frontmatter.relatedRecipes)) {
    entry.relatedRecipes = frontmatter.relatedRecipes as string[];
  }
  return entry;
}

export { categoryFolder };
