/**
 * Ecosystems accepted by MigrateMate. The list matches the recipe schema
 * ecosystem values and the language-agnostic recipe folders under recipes/.
 */
export const ECOSYSTEMS = [
  "javascript",
  "typescript",
  "python",
  "java",
  "php",
  "dotnet",
  "ruby",
  "go",
  "rust",
  "database",
  "general"
] as const;

export type Ecosystem = (typeof ECOSYSTEMS)[number];
