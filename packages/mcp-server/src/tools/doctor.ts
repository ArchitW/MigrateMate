import { execFile as nodeExecFile } from "node:child_process";
import { constants as fsConstants, existsSync } from "node:fs";
import { access, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import semver from "semver";
import { ECOSYSTEMS } from "../ecosystems.js";
import { GitHubRecipeSource } from "../recipes/githubRecipeSource.js";
import { RecipeCache } from "../recipes/recipeCache.js";
import { validateRecipeIndex } from "../recipes/recipeIndex.js";
import { DEFAULT_RECIPE_SOURCE } from "../recipes/recipeSource.js";
import { resolveAssetPath } from "../utils/assets.js";
import { normalizePath } from "../utils/paths.js";
import type { DoctorInput } from "./schemas.js";

const execFileAsync = promisify(nodeExecFile);
const OWN_PACKAGE_JSON_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../package.json");
const GIT_TIMEOUT_MS = 5000;
const NETWORK_TIMEOUT_MS = 10_000;
const ASSET_NAMES = ["recipes", "schemas", "templates"] as const;

export type DoctorStatus = "ok" | "warn" | "error";

export interface DoctorCheck {
  id: string;
  status: DoctorStatus;
  detail: string;
  remedy?: string;
}

export interface DoctorOutput {
  status: DoctorStatus;
  checks: DoctorCheck[];
  summary: string;
}

export interface OwnPackageJson {
  name?: string;
  version?: string;
  engines?: {
    node?: string;
  };
}

export type ExecFileFn = (
  file: string,
  args: string[],
  options: { timeout: number }
) => Promise<{ stdout: string; stderr: string }>;

export interface DoctorDeps {
  nodeVersion?: string;
  readOwnPackageJson?: () => Promise<OwnPackageJson>;
  execFile?: ExecFileFn;
  resolveAsset?: (relativePath: string) => string;
  pathExists?: (targetPath: string) => boolean;
  cache?: RecipeCache;
  fetchFn?: typeof fetch;
  gitTimeoutMs?: number;
  networkTimeoutMs?: number;
}

const SEVERITY_RANK: Record<DoctorStatus, number> = {
  ok: 0,
  warn: 1,
  error: 2
};

function worstStatus(checks: DoctorCheck[]): DoctorStatus {
  let worst: DoctorStatus = "ok";
  for (const check of checks) {
    if (SEVERITY_RANK[check.status] > SEVERITY_RANK[worst]) {
      worst = check.status;
    }
  }
  return worst;
}

async function readDefaultPackageJson(): Promise<OwnPackageJson> {
  const raw = await readFile(OWN_PACKAGE_JSON_PATH, "utf8");
  return JSON.parse(raw) as OwnPackageJson;
}

async function defaultExecFile(
  file: string,
  args: string[],
  options: { timeout: number }
): Promise<{ stdout: string; stderr: string }> {
  const result = await execFileAsync(file, args, { timeout: options.timeout });
  return {
    stdout: String(result.stdout ?? ""),
    stderr: String(result.stderr ?? "")
  };
}

async function runCheck(id: string, fn: () => Promise<DoctorCheck>): Promise<DoctorCheck> {
  try {
    return await fn();
  } catch (error) {
    return {
      id,
      status: "error",
      detail: `Check crashed: ${error instanceof Error ? error.message : String(error)}`
    };
  }
}

async function checkNodeVersion(deps: DoctorDeps): Promise<DoctorCheck> {
  const nodeVersion = deps.nodeVersion ?? process.version;
  const readPkg = deps.readOwnPackageJson ?? readDefaultPackageJson;
  let floor: string | undefined;
  try {
    const pkg = await readPkg();
    floor = pkg.engines?.node;
  } catch (error) {
    return {
      id: "node-version",
      status: "warn",
      detail: `Running Node.js ${nodeVersion}; could not read engines.node from package.json (${error instanceof Error ? error.message : String(error)}).`,
      remedy: "Reinstall @migratemate/mcp-server or verify packages/mcp-server/package.json."
    };
  }
  if (!floor) {
    return {
      id: "node-version",
      status: "ok",
      detail: `Running Node.js ${nodeVersion} (no engines.node floor declared).`
    };
  }
  const normalized = semver.coerce(nodeVersion)?.version ?? nodeVersion;
  if (semver.satisfies(normalized, floor)) {
    return {
      id: "node-version",
      status: "ok",
      detail: `Node.js ${nodeVersion} satisfies engines.node (${floor}).`
    };
  }
  return {
    id: "node-version",
    status: "warn",
    detail: `Node.js ${nodeVersion} does not satisfy engines.node (${floor}).`,
    remedy: `Upgrade Node.js to match ${floor}.`
  };
}

async function checkGit(deps: DoctorDeps): Promise<DoctorCheck> {
  const execFile = deps.execFile ?? defaultExecFile;
  const timeout = deps.gitTimeoutMs ?? GIT_TIMEOUT_MS;
  try {
    const { stdout } = await execFile("git", ["--version"], { timeout });
    const line = stdout.trim();
    const versionMatch = /(\d+\.\d+(?:\.\d+)?)/.exec(line);
    const version = versionMatch?.[1];
    const major = version ? Number.parseInt(version.split(".")[0] ?? "0", 10) : 0;
    if (!version || major < 2) {
      return {
        id: "git",
        status: "warn",
        detail: `Git detected (${line || "unknown version"}), but git >= 2.0 is recommended. analyze_hotspots may degrade.`,
        remedy: "Upgrade git to version 2.x or newer."
      };
    }
    return {
      id: "git",
      status: "ok",
      detail: line
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      id: "git",
      status: "warn",
      detail: `Git is unavailable (${reason}). analyze_hotspots degrades without git.`,
      remedy: "Install git (>= 2.x) and ensure it is available on PATH."
    };
  }
}

async function checkServerVersion(deps: DoctorDeps): Promise<DoctorCheck> {
  const readPkg = deps.readOwnPackageJson ?? readDefaultPackageJson;
  try {
    const pkg = await readPkg();
    if (!pkg.version) {
      return {
        id: "server-version",
        status: "error",
        detail: "package.json is missing a version field.",
        remedy: "Reinstall @migratemate/mcp-server."
      };
    }
    const label = pkg.name ? `${pkg.name}@${pkg.version}` : pkg.version;
    return {
      id: "server-version",
      status: "ok",
      detail: `Server package ${label}.`
    };
  } catch (error) {
    return {
      id: "server-version",
      status: "error",
      detail: `Could not read server package.json (${error instanceof Error ? error.message : String(error)}).`,
      remedy: "Reinstall @migratemate/mcp-server or rebuild with pnpm build."
    };
  }
}

async function checkBundledAssets(deps: DoctorDeps): Promise<DoctorCheck> {
  const resolveAsset = deps.resolveAsset ?? resolveAssetPath;
  const pathExists = deps.pathExists ?? existsSync;
  const found: string[] = [];
  const missing: string[] = [];
  for (const name of ASSET_NAMES) {
    const resolved = resolveAsset(name);
    if (pathExists(resolved)) {
      found.push(`${name}=${resolved}`);
    } else {
      missing.push(name);
    }
  }
  if (found.length === 0) {
    return {
      id: "bundled-assets",
      status: "error",
      detail: `No bundled assets found (missing: ${missing.join(", ")}).`,
      remedy: "Reinstall @migratemate/mcp-server or run pnpm build in the repository."
    };
  }
  if (missing.length > 0) {
    return {
      id: "bundled-assets",
      status: "warn",
      detail: `Partial bundled assets found; missing: ${missing.join(", ")}.`,
      remedy: "Reinstall @migratemate/mcp-server or run pnpm build in the repository."
    };
  }
  return {
    id: "bundled-assets",
    status: "ok",
    detail: `Resolved all bundled assets (${ASSET_NAMES.join(", ")}).`
  };
}

function getCacheRecipesRoot(cache: RecipeCache): string {
  return path.dirname(cache.getEcosystemDir(ECOSYSTEMS[0]));
}

async function collectFilesRecursive(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await collectFilesRecursive(full)));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

async function checkRecipeIndexes(deps: DoctorDeps): Promise<DoctorCheck> {
  const resolveAsset = deps.resolveAsset ?? resolveAssetPath;
  const pathExists = deps.pathExists ?? existsSync;
  const cache = deps.cache ?? new RecipeCache();
  const candidates: Array<{ label: string; filePath: string }> = [];

  const bundledRecipesDir = resolveAsset("recipes");
  for (const ecosystem of ECOSYSTEMS) {
    const bundledIndex = path.join(bundledRecipesDir, ecosystem, "index.json");
    if (pathExists(bundledIndex)) {
      candidates.push({ label: `bundled:${ecosystem}`, filePath: bundledIndex });
    }
    const cachedIndex = cache.getIndexPath(ecosystem);
    if (pathExists(cachedIndex)) {
      candidates.push({ label: `cache:${ecosystem}`, filePath: cachedIndex });
    }
  }

  if (candidates.length === 0) {
    return {
      id: "recipe-indexes",
      status: "warn",
      detail: "No bundled or cached recipe index files were discovered.",
      remedy: "Run refresh_recipes or verify bundled recipes exist."
    };
  }

  const invalid: string[] = [];
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(await readFile(candidate.filePath, "utf8")) as unknown;
      validateRecipeIndex(parsed);
    } catch (error) {
      invalid.push(`${candidate.filePath} (${error instanceof Error ? error.message : String(error)})`);
    }
  }

  if (invalid.length > 0) {
    return {
      id: "recipe-indexes",
      status: "warn",
      detail: `Invalid recipe index file(s): ${invalid.join("; ")}.`,
      remedy: "Run refresh_recipes for the affected ecosystem or run pnpm validate:index."
    };
  }

  return {
    id: "recipe-indexes",
    status: "ok",
    detail: `Validated ${candidates.length} recipe index file(s) (${candidates.map((c) => c.label).join(", ")}).`
  };
}

async function checkRecipeCache(deps: DoctorDeps): Promise<DoctorCheck> {
  const cache = deps.cache ?? new RecipeCache();
  const pathExists = deps.pathExists ?? existsSync;
  const cacheRecipesRoot = getCacheRecipesRoot(cache);

  if (!pathExists(cacheRecipesRoot)) {
    return {
      id: "recipe-cache",
      status: "ok",
      detail: `Cache directory ${cacheRecipesRoot} does not exist yet. Bundled offline fallback is available.`
    };
  }

  const files = await collectFilesRecursive(cacheRecipesRoot);
  const corrupt: string[] = [];
  for (const filePath of files) {
    if (!filePath.endsWith(".json")) {
      continue;
    }
    try {
      const raw = await readFile(filePath, "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (path.basename(filePath) === "index.json") {
        validateRecipeIndex(parsed);
      }
    } catch {
      corrupt.push(path.relative(cacheRecipesRoot, filePath));
    }
  }

  if (corrupt.length > 0) {
    return {
      id: "recipe-cache",
      status: "warn",
      detail: `Found ${corrupt.length} corrupt cache file(s) in ${cacheRecipesRoot}: ${corrupt.join(", ")}.`,
      remedy: "Run refresh_recipes to repair corrupt cache entries."
    };
  }

  return {
    id: "recipe-cache",
    status: "ok",
    detail: `Cache directory ${cacheRecipesRoot} contains ${files.length} file(s); all JSON entries parse cleanly.`
  };
}

async function checkWorkspace(repoPath: string): Promise<DoctorCheck> {
  const resolvedRepo = normalizePath(repoPath);
  let repoStats;
  try {
    repoStats = await stat(resolvedRepo);
  } catch {
    return {
      id: "workspace",
      status: "error",
      detail: `Repository path does not exist: ${resolvedRepo}.`,
      remedy: "Pass an existing directory path as repoPath."
    };
  }
  if (!repoStats.isDirectory()) {
    return {
      id: "workspace",
      status: "error",
      detail: `Repository path is not a directory: ${resolvedRepo}.`,
      remedy: "Pass an existing directory path as repoPath."
    };
  }

  const workspaceDir = path.join(resolvedRepo, ".migratemate");
  if (!existsSync(workspaceDir)) {
    return {
      id: "workspace",
      status: "ok",
      detail: `No .migratemate workspace found under ${resolvedRepo}.`,
      remedy: "Run generate_report to initialize the .migratemate workspace."
    };
  }

  const issues: string[] = [];
  let writable = true;
  try {
    await access(workspaceDir, fsConstants.W_OK);
  } catch {
    writable = false;
    issues.push(".migratemate directory is not writable");
  }

  const statePath = path.join(workspaceDir, "state.json");
  let ticketRefs: string[] = [];
  if (!existsSync(statePath)) {
    issues.push("state.json is missing");
  } else {
    try {
      const parsed = JSON.parse(await readFile(statePath, "utf8")) as { tickets?: Array<{ path?: unknown }> };
      if (!Array.isArray(parsed.tickets)) {
        issues.push("state.json is missing a tickets array");
      } else {
        ticketRefs = parsed.tickets
          .map((t) => (typeof t?.path === "string" ? t.path.replace(/\\/g, "/") : null))
          .filter((p): p is string => p !== null);
      }
    } catch (error) {
      issues.push(`state.json is not valid JSON (${error instanceof Error ? error.message : String(error)})`);
    }
  }

  const ticketsDir = path.join(workspaceDir, "tickets");
  const diskTickets: string[] = [];
  if (existsSync(ticketsDir)) {
    for (const entry of await readdir(ticketsDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".md")) {
        diskTickets.push(`tickets/${entry.name}`);
      }
    }
  }

  const refSet = new Set(ticketRefs);
  const diskSet = new Set(diskTickets);
  const missingOnDisk = ticketRefs.filter((ref) => !diskSet.has(ref));
  const orphanOnDisk = diskTickets.filter((file) => !refSet.has(file));

  if (missingOnDisk.length > 0) {
    issues.push(`state.json references missing ticket file(s): ${missingOnDisk.join(", ")}`);
  }
  if (orphanOnDisk.length > 0) {
    issues.push(`orphan ticket file(s) not in state.json: ${orphanOnDisk.join(", ")}`);
  }

  if (issues.length > 0) {
    return {
      id: "workspace",
      status: "warn",
      detail: `Workspace issues in ${workspaceDir}: ${issues.join("; ")}.`,
      remedy: writable
        ? "Run generate_report with overwrite=true or reconcile tickets with update_ticket."
        : "Fix write permissions on .migratemate before running generate_report or update_ticket."
    };
  }

  return {
    id: "workspace",
    status: "ok",
    detail: `Workspace ${workspaceDir} is writable; state.json valid with ${ticketRefs.length} consistent ticket file(s).`
  };
}

async function checkNetwork(deps: DoctorDeps): Promise<DoctorCheck> {
  const fetchFn = deps.fetchFn ?? fetch;
  const timeoutMs = deps.networkTimeoutMs ?? NETWORK_TIMEOUT_MS;
  const source = new GitHubRecipeSource(DEFAULT_RECIPE_SOURCE);
  const url = source.buildIndexUrl("javascript");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, { signal: controller.signal });
    if (!response.ok) {
      return {
        id: "network",
        status: "warn",
        detail: `GitHub raw index check returned HTTP ${response.status} for ${url}; offline bundled fallback still works.`,
        remedy: "Check network access or retry refresh_recipes later."
      };
    }
    return {
      id: "network",
      status: "ok",
      detail: `Reachable default recipe index (${url}, HTTP ${response.status}).`
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return {
      id: "network",
      status: "warn",
      detail: `Could not reach ${url} (${reason}); offline bundled fallback still works.`,
      remedy: "Check internet connectivity or run refresh_recipes once online."
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs read-only environment, asset, cache, optional workspace, and optional
 * network diagnostics. Never creates directories or writes files.
 */
export async function handleDoctor(input: DoctorInput, deps: DoctorDeps = {}): Promise<DoctorOutput> {
  const checks: DoctorCheck[] = [
    await runCheck("node-version", () => checkNodeVersion(deps)),
    await runCheck("git", () => checkGit(deps)),
    await runCheck("server-version", () => checkServerVersion(deps)),
    await runCheck("bundled-assets", () => checkBundledAssets(deps)),
    await runCheck("recipe-indexes", () => checkRecipeIndexes(deps)),
    await runCheck("recipe-cache", () => checkRecipeCache(deps))
  ];

  if (input.repoPath !== undefined) {
    const repoPath = input.repoPath;
    checks.push(await runCheck("workspace", () => checkWorkspace(repoPath)));
  }

  if (input.includeNetwork) {
    checks.push(await runCheck("network", () => checkNetwork(deps)));
  }

  const status = worstStatus(checks);
  const okCount = checks.filter((c) => c.status === "ok").length;
  const warnCount = checks.filter((c) => c.status === "warn").length;
  const errorCount = checks.filter((c) => c.status === "error").length;

  return {
    status,
    checks,
    summary: `doctor: ${status} (${okCount} ok, ${warnCount} warn, ${errorCount} error)`
  };
}
