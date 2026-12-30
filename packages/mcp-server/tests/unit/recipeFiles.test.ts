import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import { glob, readFile } from "../../src/utils/fs.js";

const recipesRoot = fileURLToPath(new URL("../../../../recipes", import.meta.url));
const recipesDir = path.join(recipesRoot, "javascript");
const schemaPath = fileURLToPath(new URL("../../../../schemas/recipe.schema.json", import.meta.url));

describe("official recipe files", () => {
  it("all recipe frontmatter validates against recipe.schema.json", async () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const schema = JSON.parse(readFileSync(schemaPath, "utf8")) as object;
    const validate = ajv.compile(schema);
    const files = (await glob("**/*.md", { cwd: recipesRoot })).filter(
      (file) => path.basename(file).toLowerCase() !== "readme.md"
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const parsed = matter(await readFile(file));
      const valid = validate(parsed.data);
      expect(valid, `${path.relative(recipesRoot, file)}: ${JSON.stringify(validate.errors)}`).toBe(true);
      expect(parsed.content.length).toBeGreaterThan(50);
    }
  });

  it("node-12-to-18 has the required sections and 11 migration steps", async () => {
    const parsed = matter(await readFile(path.join(recipesDir, "runtime", "node-12-to-18.md")));
    expect(parsed.data).toMatchObject({
      id: "node-12-to-18",
      title: "Upgrade Node.js 12 to Node.js 18",
      ecosystem: "javascript",
      category: "runtime",
      risk: "high",
      status: "stable",
      requiresTests: true,
      source: { name: "node", versionRange: "12.x" },
      target: { name: "node", versionRange: "18.x" }
    });
    for (const heading of [
      "## Summary",
      "## When to Use",
      "## Pre-checks",
      "## Risks",
      "## Migration Steps",
      "## Validation",
      "## Rollback"
    ]) {
      expect(parsed.content).toContain(heading);
    }
    const stepsSection = parsed.content.split("## Migration Steps")[1]?.split("## Validation")[0] ?? "";
    const numberedSteps = stepsSection.split("\n").filter((line) => /^\d+\.\s/.test(line));
    expect(numberedSteps).toHaveLength(11);
  });
});
