import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import matter from "gray-matter";
import { glob, readFile } from "../src/utils/fs.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../../..");
const recipesRoot = path.join(repoRoot, "recipes");
const recipeSchemaPath = path.join(repoRoot, "schemas", "recipe.schema.json");
const indexSchemaPath = path.join(repoRoot, "schemas", "recipe-index.schema.json");

function compileSchema(schemaPath: string) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  return ajv.compile(JSON.parse(readFileSync(schemaPath, "utf8")) as object);
}

async function validateRecipes(): Promise<void> {
  const validate = compileSchema(recipeSchemaPath);
  const files = (await glob("**/*.md", { cwd: recipesRoot })).filter(
    (file) => path.basename(file).toLowerCase() !== "readme.md"
  );
  const failures: string[] = [];
  for (const file of files) {
    const parsed = matter(await readFile(file));
    if (!validate(parsed.data)) {
      failures.push(`${path.relative(repoRoot, file)}: ${JSON.stringify(validate.errors)}`);
    }
    if (parsed.content.trim().length < 50) {
      failures.push(`${path.relative(repoRoot, file)}: Markdown body is too short.`);
    }
  }
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`Validated ${files.length} recipe files against recipe.schema.json.`);
}

async function validateIndex(): Promise<void> {
  const validateIndexSchema = compileSchema(indexSchemaPath);
  const validateRecipe = compileSchema(recipeSchemaPath);
  const indexFiles = await glob("*/index.json", { cwd: recipesRoot });
  const failures: string[] = [];
  let totalEntries = 0;

  for (const indexFile of indexFiles) {
    const index = JSON.parse(readFileSync(indexFile, "utf8")) as {
      recipes: Array<{ id: string; path: string }>;
    };
    if (!validateIndexSchema(index)) {
      failures.push(`${path.relative(repoRoot, indexFile)}: ${JSON.stringify(validateIndexSchema.errors)}`);
      continue;
    }
    const seenIds = new Set<string>();
    const seenPaths = new Set<string>();
    for (const entry of index.recipes) {
      totalEntries += 1;
      if (seenIds.has(entry.id)) {
        failures.push(`${path.relative(repoRoot, indexFile)}: Duplicate recipe id in index: ${entry.id}`);
      }
      seenIds.add(entry.id);
      if (seenPaths.has(entry.path)) {
        failures.push(`${path.relative(repoRoot, indexFile)}: Duplicate recipe path in index: ${entry.path}`);
      }
      seenPaths.add(entry.path);
      const recipeFile = path.join(repoRoot, entry.path);
      if (!existsSync(recipeFile)) {
        failures.push(`${path.relative(repoRoot, indexFile)}: Index entry "${entry.id}" points to a missing recipe file: ${entry.path}`);
        continue;
      }
      const parsed = matter(readFileSync(recipeFile, "utf8"));
      if (!validateRecipe(parsed.data)) {
        failures.push(`${path.relative(repoRoot, indexFile)}: Recipe "${entry.id}" frontmatter is invalid: ${JSON.stringify(validateRecipe.errors)}`);
        continue;
      }
      if (parsed.data.id !== entry.id) {
        failures.push(`${path.relative(repoRoot, indexFile)}: Recipe "${entry.id}" frontmatter id does not match: ${String(parsed.data.id)}`);
      }
    }
  }
  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  console.log(`Validated ${indexFiles.length} recipe index file(s) with ${totalEntries} entries and all recipe files.`);
}

const mode = process.argv[2] ?? "recipes";
if (mode === "index") {
  await validateIndex();
} else if (mode === "recipes") {
  await validateRecipes();
} else {
  console.error(`Unknown validation mode: ${mode}. Use "recipes" or "index".`);
  process.exit(1);
}
