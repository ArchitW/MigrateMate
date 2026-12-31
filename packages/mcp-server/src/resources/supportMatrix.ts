import type { Ecosystem } from "../ecosystems.js";
import { profileRegistry, type ProfileDefinition, type ProfileRegistry } from "../profiles/index.js";
import { loadBundledRecipeIndex } from "../recipes/bundledRecipes.js";
import type { RecipePortMetadata, RecipeStatus } from "../recipes/recipeTypes.js";

export const SUPPORT_MATRIX_URI = "migratemate://support-matrix";

export interface SupportMatrixPortRecipe {
  id: string;
  sourceEcosystem: string;
  target: string;
  status: RecipeStatus;
  port?: RecipePortMetadata;
}

export interface SupportMatrixEntry {
  id: string;
  label: string;
  analyzer: ProfileDefinition["capabilities"]["analyzer"];
  dependencyGraph: ProfileDefinition["capabilities"]["dependencyGraph"];
  seamDetection: ProfileDefinition["capabilities"]["seamDetection"];
  recipeCoverage: ProfileDefinition["capabilities"]["recipeCoverage"];
  recipeCount: number;
  portRecipes: SupportMatrixPortRecipe[];
}

export interface SupportMatrixPayload {
  schemaVersion: "1";
  supportTiers: Array<{ tier: string; requirement: string }>;
  totalProfiles: number;
  totalBundledRecipes: number;
  ecosystems: SupportMatrixEntry[];
  portRecipes: SupportMatrixPortRecipe[];
}

export const SUPPORT_TIER_DEFINITIONS = [
  {
    tier: "verified pair",
    requirement: "A status:stable kind:port recipe exists with committed end-to-end verification evidence."
  },
  {
    tier: "profile-only heuristics",
    requirement: "Source profile supports static dependency extraction and target ecosystem is registered in the profile registry (no verified stable port recipe yet)."
  },
  {
    tier: "unsupported target — process-only plan",
    requirement: "Source lacks static dependency extraction or target has no registered profile; plan falls back to stack-agnostic general baselines and SUPPLY placeholders."
  }
] as const;

/**
 * Derives the server-global support matrix directly from the active profile
 * registry and bundled recipe indexes. Nothing is hardcoded.
 */
export function buildSupportMatrix<T extends ProfileDefinition>(
  registry: ProfileRegistry<T> = profileRegistry as unknown as ProfileRegistry<T>
): SupportMatrixPayload {
  const ecosystems: SupportMatrixEntry[] = [];
  const allPortRecipes: SupportMatrixPortRecipe[] = [];
  let totalBundledRecipes = 0;

  for (const profile of registry.list()) {
    const index = loadBundledRecipeIndex(profile.id as Ecosystem);
    const recipes = index?.recipes ?? [];
    totalBundledRecipes += recipes.length;

    const portRecipes: SupportMatrixPortRecipe[] = recipes
      .filter((entry) => entry.kind === "port")
      .map((entry) => ({
        id: entry.id,
        sourceEcosystem: profile.id,
        target: entry.target?.name ?? "unknown",
        status: entry.status,
        ...(entry.port ? { port: entry.port } : {})
      }));

    allPortRecipes.push(...portRecipes);
    ecosystems.push({
      id: profile.id,
      label: profile.label,
      analyzer: profile.capabilities.analyzer,
      dependencyGraph: profile.capabilities.dependencyGraph,
      seamDetection: profile.capabilities.seamDetection,
      recipeCoverage: recipes.length > 0 ? "present" : "none",
      recipeCount: recipes.length,
      portRecipes
    });
  }

  return {
    schemaVersion: "1",
    supportTiers: [...SUPPORT_TIER_DEFINITIONS],
    totalProfiles: ecosystems.length,
    totalBundledRecipes,
    ecosystems,
    portRecipes: allPortRecipes
  };
}
