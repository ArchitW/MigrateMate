import type { RepositoryAnalysis } from "../analyzers/types.js";
import type { RecipeIndex } from "../recipes/recipeTypes.js";
import type { MissingSkill } from "./skillTypes.js";

/**
 * Returns all lowercased package names covered by an active skill (recipe).
 * A skill covers its source technology and its applicability package lists.
 * Deprecated recipes do not cover dependencies.
 */
export function collectCoveredPackages(index: RecipeIndex): Set<string> {
  const covered = new Set<string>();
  for (const recipe of index.recipes) {
    if (recipe.status === "deprecated") {
      continue;
    }
    if (recipe.source?.name) {
      covered.add(recipe.source.name.toLowerCase());
    }
    for (const name of recipe.applicability?.packageDependencies ?? []) {
      covered.add(name.toLowerCase());
    }
    for (const name of recipe.applicability?.packageDevDependencies ?? []) {
      covered.add(name.toLowerCase());
    }
  }
  return covered;
}

/**
 * Finds dependencies and devDependencies of a repository that no active skill
 * covers. Returns entries sorted by dependency name.
 */
export function detectMissingSkills(
  analysis: RepositoryAnalysis,
  indexOrIndexes: RecipeIndex | RecipeIndex[]
): MissingSkill[] {
  const indexes = Array.isArray(indexOrIndexes) ? indexOrIndexes : [indexOrIndexes];
  const covered = new Set<string>();
  for (const index of indexes) {
    for (const name of collectCoveredPackages(index)) {
      covered.add(name);
    }
  }
  const missing: MissingSkill[] = [];

  for (const dependencyType of ["dependencies", "devDependencies"] as const) {
    const map =
      dependencyType === "dependencies" ? analysis.dependencies : analysis.devDependencies;
    for (const dependency of Object.keys(map)) {
      if (covered.has(dependency.toLowerCase())) {
        continue;
      }
      const version = map[dependency] ?? "*";
      missing.push({
        dependency,
        version,
        dependencyType,
        reason: `No skill covers ${dependency} at version ${version}. Create a new skill to fill this gap.`
      });
    }
  }

  return missing.sort((a, b) => a.dependency.localeCompare(b.dependency));
}
