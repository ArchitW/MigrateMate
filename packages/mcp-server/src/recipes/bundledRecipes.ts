import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Ecosystem } from "../ecosystems.js";
import { validateRecipeIndex } from "./recipeIndex.js";
import type { RecipeIndex } from "./recipeTypes.js";
import { isPathSafe } from "../utils/paths.js";

const BUNDLED_RECIPES_ROOT = fileURLToPath(new URL("../../../../recipes", import.meta.url));

/**
 * Loads the bundled recipe index from the local repository/package when
 * available. Returns null if no bundled index exists for the ecosystem.
 */
export function loadBundledRecipeIndex(ecosystem: Ecosystem): RecipeIndex | null {
  const indexPath = path.join(BUNDLED_RECIPES_ROOT, ecosystem, "index.json");
  if (!existsSync(indexPath)) {
    return null;
  }
  const parsed = JSON.parse(readFileSync(indexPath, "utf8")) as unknown;
  return validateRecipeIndex(parsed);
}

/**
 * Loads a bundled recipe Markdown file from the local repository/package when
 * available. Returns null if missing or unsafe.
 */
export function loadBundledRecipeMarkdown(ecosystem: Ecosystem, recipePath: string): string | null {
  const normalized = recipePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (normalized.split("/").includes("..")) {
    return null;
  }
  const relative = normalized.startsWith("recipes/") ? normalized.slice("recipes/".length) : `${ecosystem}/${normalized}`;
  const target = path.resolve(BUNDLED_RECIPES_ROOT, relative);
  if (!isPathSafe(target, BUNDLED_RECIPES_ROOT) || !existsSync(target)) {
    return null;
  }
  return readFileSync(target, "utf8");
}
