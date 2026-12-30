import { appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import {
  computeFreshnessFindings,
  type EndOfLifeCycle,
  type FreshnessFinding,
  type RecipeFreshnessMeta
} from "../src/recipes/freshness.js";
import { glob, readFile } from "../src/utils/fs.js";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRepoRoot = path.resolve(scriptDir, "../../..");
const defaultRecipesRoot = path.join(defaultRepoRoot, "recipes");

const FETCH_TIMEOUT_MS = 10_000;
const USER_AGENT = "migratemate-freshness-check/0.1 (+https://github.com/ArchitW/MigrateMate)";

export interface FreshnessCheckOptions {
  repoRoot?: string;
  recipesRoot?: string;
  today?: string | Date;
  strict?: boolean;
  ci?: boolean;
  stepSummaryPath?: string;
  fetchImpl?: typeof fetch;
  log?: (line: string) => void;
}

export interface FreshnessCheckResult {
  exitCode: 0 | 1;
  totalRecipes: number;
  mappedRecipes: number;
  unmappedRecipes: number;
  productsFetched: number;
  fetchWarnings: string[];
  findings: FreshnessFinding[];
  totalWarnings: number;
}

function toRecipeMeta(repoRoot: string, filePath: string, data: Record<string, unknown>): RecipeFreshnessMeta {
  const relPath = path.relative(repoRoot, filePath).split(path.sep).join("/");
  const id = typeof data.id === "string" && data.id.length > 0 ? data.id : path.basename(filePath, ".md");
  const verifiedAt = typeof data.verifiedAt === "string" ? data.verifiedAt : undefined;
  let freshness: RecipeFreshnessMeta["freshness"];

  if (typeof data.freshness === "object" && data.freshness !== null && !Array.isArray(data.freshness)) {
    const raw = data.freshness as Record<string, unknown>;
    if (typeof raw.product === "string" && raw.product.length > 0 && raw.cycle !== undefined) {
      freshness = { product: raw.product, cycle: String(raw.cycle) };
    }
  }

  return {
    id,
    path: relPath,
    ...(verifiedAt !== undefined ? { verifiedAt } : {}),
    ...(freshness ? { freshness } : {})
  };
}

async function fetchProductCycles(product: string, fetchImpl: typeof fetch): Promise<EndOfLifeCycle[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const url = `https://endoflife.date/api/${encodeURIComponent(product)}.json`;
    const response = await fetchImpl(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) {
      throw new Error("unexpected non-array response");
    }
    return payload as EndOfLifeCycle[];
  } finally {
    clearTimeout(timer);
  }
}

function formatSummaryMarkdown(result: FreshnessCheckResult): string {
  const lines = [
    "## Recipe Freshness Check",
    "",
    `- Total recipes scanned: ${result.totalRecipes}`,
    `- Mapped recipes checked: ${result.mappedRecipes}`,
    `- Unmapped recipes skipped: ${result.unmappedRecipes}`,
    `- Products fetched: ${result.productsFetched}`,
    `- Warnings: ${result.totalWarnings}`,
    ""
  ];
  if (result.fetchWarnings.length > 0) {
    lines.push("### Fetch Warnings", "");
    for (const warning of result.fetchWarnings) {
      lines.push(`- ${warning}`);
    }
    lines.push("");
  }
  if (result.findings.length > 0) {
    lines.push("| Recipe | Path | Code | Message |", "|---|---|---|---|");
    for (const finding of result.findings) {
      lines.push(`| \`${finding.recipeId}\` | \`${finding.path}\` | \`${finding.code}\` | ${finding.message} |`);
    }
    lines.push("");
  } else {
    lines.push("No recipe freshness warnings found.", "");
  }
  return lines.join("\n");
}

/**
 * Loads bundled recipes, fetches endoflife.date cycle data once per product,
 * emits console/CI/step-summary warnings, and returns exit code 0 by default
 * (or 1 when strict is true and any warning was produced).
 */
export async function runFreshnessCheck(options: FreshnessCheckOptions = {}): Promise<FreshnessCheckResult> {
  const repoRoot = options.repoRoot ?? defaultRepoRoot;
  const recipesRoot = options.recipesRoot ?? path.join(repoRoot, "recipes");
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const strict = options.strict ?? false;
  const ci = options.ci ?? process.env.CI === "true";
  const stepSummaryPath = options.stepSummaryPath ?? process.env.GITHUB_STEP_SUMMARY;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? ((line: string) => console.log(line));

  const files = await glob("**/*.md", { cwd: recipesRoot });
  const metas: RecipeFreshnessMeta[] = [];
  for (const file of files) {
    if (path.basename(file).toLowerCase() === "readme.md") {
      continue;
    }
    const parsed = matter(await readFile(file));
    metas.push(toRecipeMeta(repoRoot, file, parsed.data as Record<string, unknown>));
  }

  const mapped = metas.filter((meta) => meta.freshness !== undefined);
  const unmappedRecipes = metas.length - mapped.length;
  const cycleCache = new Map<string, EndOfLifeCycle[] | undefined>();
  const fetchWarnings: string[] = [];

  for (const meta of mapped) {
    const product = meta.freshness!.product;
    if (cycleCache.has(product)) {
      continue;
    }
    try {
      const cycles = await fetchProductCycles(product, fetchImpl);
      cycleCache.set(product, cycles);
    } catch (error) {
      cycleCache.set(product, undefined);
      const reason = error instanceof Error ? error.message : String(error);
      const warning = `could not check ${product} (${reason})`;
      fetchWarnings.push(warning);
      if (ci) {
        log(`::warning::${warning}`);
      }
    }
  }

  const findings: FreshnessFinding[] = [];
  for (const meta of mapped) {
    const cycles = cycleCache.get(meta.freshness!.product);
    const recipeFindings = computeFreshnessFindings(meta, cycles, today);
    for (const finding of recipeFindings) {
      findings.push(finding);
      if (ci) {
        log(`::warning file=${finding.path}::${finding.message}`);
      }
    }
  }

  const totalWarnings = fetchWarnings.length + findings.length;
  const exitCode: 0 | 1 = strict && totalWarnings > 0 ? 1 : 0;

  const result: FreshnessCheckResult = {
    exitCode,
    totalRecipes: metas.length,
    mappedRecipes: mapped.length,
    unmappedRecipes,
    productsFetched: cycleCache.size,
    fetchWarnings,
    findings,
    totalWarnings
  };

  log(
    `Recipe freshness summary: ${result.totalRecipes} total, ${result.mappedRecipes} mapped, ${result.unmappedRecipes} unmapped, ${result.productsFetched} product(s) checked, ${result.totalWarnings} warning(s).`
  );
  for (const warning of fetchWarnings) {
    log(`WARN: ${warning}`);
  }
  for (const finding of findings) {
    log(`WARN [${finding.code}] ${finding.path}: ${finding.message}`);
  }

  if (stepSummaryPath) {
    appendFileSync(stepSummaryPath, formatSummaryMarkdown(result) + "\n", "utf8");
  }

  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const strict = process.argv.includes("--strict");
  const result = await runFreshnessCheck({ strict });
  process.exit(result.exitCode);
}
