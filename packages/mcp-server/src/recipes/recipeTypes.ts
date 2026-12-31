import type { Ecosystem } from "../ecosystems.js";

export type { Ecosystem };

export type RecipeRisk = "low" | "medium" | "high" | "critical";
export type RecipeStatus = "draft" | "stable" | "deprecated";
export type RecipeKind = "upgrade" | "port";

export interface RecipePortMetadata {
  strategy?: string;
  boundary?: string;
  oracle?: string;
}

export interface RecipeTechnologyRef {
  name?: string;
  versionRange?: string;
}

export interface RecipeApplicability {
  files?: string[];
  packageDependencies?: string[];
  packageDevDependencies?: string[];
  scripts?: string[];
  indicators?: string[];
}

export interface RecipeIndexEntry {
  id: string;
  title: string;
  description: string;
  path: string;
  category: string;
  risk: RecipeRisk;
  status: RecipeStatus;
  requiresTests: boolean;
  tags: string[];
  source?: RecipeTechnologyRef;
  target?: RecipeTechnologyRef;
  applicability?: RecipeApplicability;
  relatedRecipes?: string[];
  kind?: RecipeKind;
  port?: RecipePortMetadata;
}

export interface RecipeIndex {
  schemaVersion: string;
  ecosystem: Ecosystem;
  generatedAt: string;
  source: {
    name: string;
    repo: string;
    branch: string;
    basePath: string;
  };
  recipes: RecipeIndexEntry[];
}

export interface RecipeDocument {
  id: string;
  title: string;
  frontmatter: Record<string, unknown>;
  content: string;
  sourceUrl?: string;
  cached: boolean;
}
