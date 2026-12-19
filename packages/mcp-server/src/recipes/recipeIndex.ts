import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import type { ValidateFunction } from "ajv";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { RecipeCache } from "./recipeCache.js";
import type { Ecosystem, RecipeIndex, RecipeIndexEntry } from "./recipeTypes.js";

const SCHEMA_PATH = fileURLToPath(new URL("../../../../schemas/recipe-index.schema.json", import.meta.url));

let cachedValidator: ValidateFunction | undefined;

function getIndexValidator(): ValidateFunction {
  if (cachedValidator) {
    return cachedValidator;
  }
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const schema = JSON.parse(readFileSync(SCHEMA_PATH, "utf8")) as object;
  cachedValidator = ajv.compile(schema);
  return cachedValidator;
}

/**
 * Validates an unknown value against schemas/recipe-index.schema.json.
 * Returns the typed index or throws RECIPE_INDEX_INVALID with details.
 */
export function validateRecipeIndex(value: unknown): RecipeIndex {
  const validate = getIndexValidator();
  if (validate(value)) {
    return value as RecipeIndex;
  }
  const issues = (validate.errors ?? []).map((error) => ({
    path: error.instancePath || "/",
    message: error.message ?? "is invalid"
  }));
  throw new MigrateMateError(
    ERROR_CODES.RECIPE_INDEX_INVALID,
    "Recipe index does not match schemas/recipe-index.schema.json. Run refresh_recipes to download a valid index.",
    { issues }
  );
}

/**
 * Loads the cached recipe index for one ecosystem and validates it against
 * the recipe index schema. Throws RECIPE_INDEX_NOT_FOUND when no cached index
 * exists.
 */
export async function loadRecipeIndex(
  ecosystem: Ecosystem,
  cache: RecipeCache = new RecipeCache()
): Promise<RecipeIndex> {
  const index = await cache.readIndex(ecosystem);
  if (index === null) {
    throw new MigrateMateError(
      ERROR_CODES.RECIPE_INDEX_NOT_FOUND,
      `No cached recipe index exists for ${ecosystem}. Run refresh_recipes to download it.`,
      { ecosystem, cachePath: cache.getIndexPath(ecosystem) }
    );
  }
  return validateRecipeIndex(index);
}

/**
 * Finds one recipe entry by id. Returns null when it is not in the index.
 */
export function getRecipeEntry(index: RecipeIndex, id: string): RecipeIndexEntry | null {
  return index.recipes.find((recipe) => recipe.id === id) ?? null;
}

/**
 * Returns all recipe entries in the index.
 */
export function listRecipes(index: RecipeIndex): RecipeIndexEntry[] {
  return [...index.recipes];
}

/**
 * Builds an index with no recipes for an ecosystem that has no published
 * index yet. Used when a repository has no covering ecosystem library.
 */
export function createEmptyIndex(
  ecosystem: Ecosystem,
  source?: { name?: string; repo?: string; branch?: string; basePath?: string }
): RecipeIndex {
  return {
    schemaVersion: "0.1",
    ecosystem,
    generatedAt: new Date().toISOString(),
    source: {
      name: source?.name ?? "official",
      repo: source?.repo ?? "ArchitW/MigrateMate",
      branch: source?.branch ?? "main",
      basePath: source?.basePath ?? "recipes"
    },
    recipes: []
  };
}
