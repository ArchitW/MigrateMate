import path from "node:path";
import type { Ecosystem } from "../../ecosystems.js";
import { exists, glob, readFile } from "../../utils/fs.js";
import { parseJson } from "../../utils/json.js";
import type { PackageManager } from "../types.js";

export interface ManifestSignal {
  ecosystem: Ecosystem;
  manifest: string;
  packageManager?: PackageManager;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  runtimeVersions: Record<string, string>;
  frameworks: string[];
  lockfiles: string[];
  projectName?: string;
}

const SCAN_IGNORE = [
  "**/node_modules/**",
  "**/.git/**",
  "**/vendor/**",
  "**/dist/**",
  "**/build/**",
  "**/target/**",
  "**/bin/**",
  "**/obj/**",
  "**/.venv/**",
  "**/venv/**",
  "**/__pycache__/**"
];

function asStringRecord(value: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return result;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string") {
      result[key] = entry;
    }
  }
  return result;
}

function addFrameworks(ecosystem: Ecosystem, allDependencies: Record<string, string>, target: Set<string>): void {
  const names = Object.keys(allDependencies).map((name) => name.toLowerCase());
  const has = (pattern: RegExp) => names.some((name) => pattern.test(name));
  switch (ecosystem) {
    case "javascript":
    case "typescript":
      if (has(/^react(-dom)?$/)) target.add("react");
      if (has(/^next$/)) target.add("nextjs");
      if (has(/^vue$/)) target.add("vue");
      if (has(/^nuxt/)) target.add("nuxt");
      if (has(/^@angular\/core$/)) target.add("angular");
      if (has(/^express$/)) target.add("express");
      if (has(/^@nestjs\/core$/)) target.add("nestjs");
      if (has(/^svelte$/)) target.add("svelte");
      break;
    case "php":
      if (has(/^laravel\/framework$/)) target.add("laravel");
      if (has(/^symfony\//)) target.add("symfony");
      if (has(/^cakephp\/cakephp$/)) target.add("cakephp");
      if (has(/^codeigniter4\/framework$/)) target.add("codeigniter");
      break;
    case "python":
      if (has(/^django$/)) target.add("django");
      if (has(/^flask$/)) target.add("flask");
      if (has(/^fastapi$/)) target.add("fastapi");
      if (has(/^tornado$/)) target.add("tornado");
      if (has(/^pyramid$/)) target.add("pyramid");
      break;
    case "java":
      if (has(/spring/)) target.add("spring");
      if (has(/quarkus/)) target.add("quarkus");
      if (has(/micronaut/)) target.add("micronaut");
      break;
    case "dotnet":
      if (has(/^microsoft\.aspnetcore/)) target.add("aspnetcore");
      if (has(/^microsoft\.entityframeworkcore/)) target.add("entityframework");
      break;
    case "ruby":
      if (has(/^rails$/)) target.add("rails");
      if (has(/^sinatra$/)) target.add("sinatra");
      break;
    case "go":
      if (has(/gin-gonic\/gin/)) target.add("gin");
      if (has(/labstack\/echo/)) target.add("echo");
      if (has(/gofiber\/fiber/)) target.add("fiber");
      if (has(/go-chi\/chi/)) target.add("chi");
      break;
    case "rust":
      if (has(/^axum$/)) target.add("axum");
      if (has(/^actix-web$/)) target.add("actix-web");
      if (has(/^rocket$/)) target.add("rocket");
      if (has(/^warp$/)) target.add("warp");
      break;
    default:
      break;
  }
}

function parseRequirementLine(line: string): { name: string; version: string } | null {
  const cleaned = line.replace(/#.*$/, "").trim();
  if (cleaned.length === 0 || cleaned.startsWith("-")) {
    return null;
  }
  const match = /^([A-Za-z0-9_.-]+)(?:\[[^\]]*\])?\s*(.*)$/.exec(cleaned);
  if (!match?.[1]) {
    return null;
  }
  return { name: match[1].toLowerCase(), version: match[2]?.trim() || "*" };
}

function parseRequirements(content: string): Record<string, string> {
  const deps: Record<string, string> = {};
  for (const line of content.split(/\r?\n/)) {
    const parsed = parseRequirementLine(line);
    if (parsed) {
      deps[parsed.name] = parsed.version;
    }
  }
  return deps;
}

function parsePoetryDependencies(content: string): Record<string, string> {
  const deps: Record<string, string> = {};
  const section = /^\[tool\.poetry\.dependencies\]\s*$([\s\S]*?)(?=^\[|\Z)/m.exec(content)?.[1] ?? "";
  for (const line of section.split(/\r?\n/)) {
    const match = /^([A-Za-z0-9_.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{[^}]*version\s*=\s*["']([^"']+)["'][^}]*\}|\[[^\]]*\])/.exec(
      line.trim()
    );
    if (match?.[1]) {
      deps[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "*";
    }
  }
  return deps;
}

function parsePipfile(content: string): { deps: Record<string, string>; devDeps: Record<string, string> } {
  const deps: Record<string, string> = {};
  const devDeps: Record<string, string> = {};
  let section = "";
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    const heading = /^\[([^\]]+)\]$/.exec(line);
    if (heading?.[1]) {
      section = heading[1].trim();
      continue;
    }
    if (section !== "packages" && section !== "dev-packages") {
      continue;
    }
    const match = /^([A-Za-z0-9_.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{[^}]*version\s*=\s*["']([^"']+)["'][^}]*\})/.exec(line);
    if (!match?.[1]) {
      continue;
    }
    const target = section === "packages" ? deps : devDeps;
    target[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "*";
  }
  return { deps, devDeps };
}

function parseTomlDependencySections(content: string): { deps: Record<string, string>; devDeps: Record<string, string>; name?: string; rustVersion?: string } {
  const deps: Record<string, string> = {};
  const devDeps: Record<string, string> = {};
  let current = "";
  let name: string | undefined;
  let rustVersion: string | undefined;
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    const heading = /^\[([^\]]+)\]$/.exec(line);
    if (heading?.[1]) {
      current = heading[1].trim();
      continue;
    }
    if (current === "package") {
      const nameMatch = /^name\s*=\s*["']([^"']+)["']/.exec(line);
      if (nameMatch?.[1]) {
        name = nameMatch[1];
      }
      const rustMatch = /^rust-version\s*=\s*["']([^"']+)["']/.exec(line);
      if (rustMatch?.[1]) {
        rustVersion = rustMatch[1];
      }
      continue;
    }
    const isDev = current === "dev-dependencies" || current.startsWith("dev-dependencies.");
    const isDep = current === "dependencies" || current.startsWith("dependencies.");
    if (!isDep && !isDev) {
      continue;
    }
    if (current.startsWith("dependencies.") || current.startsWith("dev-dependencies.")) {
      const key = current.split(".")[1];
      const versionMatch = /^version\s*=\s*["']([^"']+)["']/.exec(line);
      if (key && versionMatch?.[1]) {
        (isDev ? devDeps : deps)[key.toLowerCase()] = versionMatch[1];
      }
      continue;
    }
    const match = /^([A-Za-z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{[^}]*version\s*=\s*["']([^"']+)["'][^}]*\})/.exec(line);
    if (match?.[1]) {
      (isDev ? devDeps : deps)[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? "*";
    }
  }
  return {
    deps,
    devDeps,
    ...(name ? { name } : {}),
    ...(rustVersion ? { rustVersion } : {})
  };
}

async function parsePackageJsonSignal(repoPath: string): Promise<ManifestSignal> {
  const parsed = parseJson<Record<string, unknown>>(await readFile(path.join(repoPath, "package.json")));
  const dependencies = asStringRecord(parsed.dependencies);
  const devDependencies = asStringRecord(parsed.devDependencies);
  const lockfiles: string[] = [];
  let packageManager: PackageManager = "unknown";
  const managers: Array<{ pm: PackageManager; files: string[] }> = [
    { pm: "pnpm", files: ["pnpm-lock.yaml"] },
    { pm: "yarn", files: ["yarn.lock"] },
    { pm: "npm", files: ["package-lock.json"] },
    { pm: "bun", files: ["bun.lock", "bun.lockb"] }
  ];
  for (const entry of managers) {
    for (const file of entry.files) {
      if (await exists(path.join(repoPath, file))) {
        lockfiles.push(file);
        if (packageManager === "unknown") {
          packageManager = entry.pm;
        }
      }
    }
  }
  const engines = asStringRecord(parsed.engines);
  const frameworks = new Set<string>();
  addFrameworks("javascript", { ...dependencies, ...devDependencies }, frameworks);
  return {
    ecosystem: "javascript",
    manifest: "package.json",
    ...(packageManager !== "unknown" ? { packageManager } : {}),
    dependencies,
    devDependencies,
    runtimeVersions: engines.node ? { node: engines.node } : {},
    frameworks: [...frameworks],
    lockfiles,
    ...(typeof parsed.name === "string" ? { projectName: parsed.name } : {})
  };
}

async function parseComposerSignal(repoPath: string): Promise<ManifestSignal> {
  const parsed = parseJson<Record<string, unknown>>(await readFile(path.join(repoPath, "composer.json")));
  const rawRequire = asStringRecord(parsed.require);
  const rawDev = asStringRecord(parsed["require-dev"]);
  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {};
  const runtimeVersions: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawRequire)) {
    if (key.toLowerCase() === "php") {
      runtimeVersions.php = value;
    } else if (!key.toLowerCase().startsWith("ext-")) {
      dependencies[key] = value;
    }
  }
  for (const [key, value] of Object.entries(rawDev)) {
    if (!key.toLowerCase().startsWith("ext-")) {
      devDependencies[key] = value;
    }
  }
  const frameworks = new Set<string>();
  addFrameworks("php", { ...dependencies, ...devDependencies }, frameworks);
  return {
    ecosystem: "php",
    manifest: "composer.json",
    packageManager: "composer",
    dependencies,
    devDependencies,
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(repoPath, "composer.lock"))) ? ["composer.lock"] : [],
    ...(typeof parsed.name === "string" ? { projectName: parsed.name } : {})
  };
}

async function parsePythonSignals(repoPath: string): Promise<ManifestSignal[]> {
  const signals: ManifestSignal[] = [];
  const requirementsPath = path.join(repoPath, "requirements.txt");
  if (await exists(requirementsPath)) {
    const dependencies = parseRequirements(await readFile(requirementsPath));
    const frameworks = new Set<string>();
    addFrameworks("python", dependencies, frameworks);
    signals.push({
      ecosystem: "python",
      manifest: "requirements.txt",
      packageManager: "pip",
      dependencies,
      devDependencies: {},
      runtimeVersions: {},
      frameworks: [...frameworks],
      lockfiles: []
    });
  }
  const pyprojectPath = path.join(repoPath, "pyproject.toml");
  if (await exists(pyprojectPath)) {
    const content = await readFile(pyprojectPath);
    const poetryDeps = parsePoetryDependencies(content);
    const arrayMatch = /dependencies\s*=\s*\[([\s\S]*?)\]/.exec(content);
    const arrayDeps = arrayMatch?.[1] ? parseRequirements(arrayMatch[1].replace(/["']/g, "").replace(/,/g, "\n")) : {};
    const runtimeVersions: Record<string, string> = {};
    if (poetryDeps.python) {
      runtimeVersions.python = poetryDeps.python;
      delete poetryDeps.python;
    }
    const dependencies = { ...arrayDeps, ...poetryDeps };
    const lockfiles: string[] = [];
    let packageManager: PackageManager = content.includes("[tool.poetry]") ? "poetry" : "pip";
    if (await exists(path.join(repoPath, "poetry.lock"))) {
      lockfiles.push("poetry.lock");
    }
    if (await exists(path.join(repoPath, "uv.lock"))) {
      lockfiles.push("uv.lock");
      packageManager = "uv";
    }
    const frameworks = new Set<string>();
    addFrameworks("python", dependencies, frameworks);
    signals.push({
      ecosystem: "python",
      manifest: "pyproject.toml",
      packageManager,
      dependencies,
      devDependencies: {},
      runtimeVersions,
      frameworks: [...frameworks],
      lockfiles
    });
  }
  const pipfilePath = path.join(repoPath, "Pipfile");
  if (await exists(pipfilePath)) {
    const { deps, devDeps } = parsePipfile(await readFile(pipfilePath));
    const frameworks = new Set<string>();
    addFrameworks("python", { ...deps, ...devDeps }, frameworks);
    signals.push({
      ecosystem: "python",
      manifest: "Pipfile",
      packageManager: "pipenv",
      dependencies: deps,
      devDependencies: devDeps,
      runtimeVersions: {},
      frameworks: [...frameworks],
      lockfiles: (await exists(path.join(repoPath, "Pipfile.lock"))) ? ["Pipfile.lock"] : []
    });
  }
  const setupPath = path.join(repoPath, "setup.py");
  if ((await exists(setupPath)) && signals.length === 0) {
    signals.push({
      ecosystem: "python",
      manifest: "setup.py",
      packageManager: "pip",
      dependencies: {},
      devDependencies: {},
      runtimeVersions: {},
      frameworks: [],
      lockfiles: []
    });
  }
  return signals;
}

async function parseJavaSignals(repoPath: string): Promise<ManifestSignal[]> {
  const signals: ManifestSignal[] = [];
  const pomPath = path.join(repoPath, "pom.xml");
  if (await exists(pomPath)) {
    const content = await readFile(pomPath);
    const dependencies: Record<string, string> = {};
    const devDependencies: Record<string, string> = {};
    for (const match of content.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)) {
      const block = match[1] ?? "";
      const artifact = /<artifactId>\s*([^<\s]+)\s*<\/artifactId>/.exec(block)?.[1];
      const group = /<groupId>\s*([^<\s]+)\s*<\/groupId>/.exec(block)?.[1];
      const version = /<version>\s*([^<\s]+)\s*<\/version>/.exec(block)?.[1] ?? "*";
      const scope = /<scope>\s*([^<\s]+)\s*<\/scope>/.exec(block)?.[1];
      if (artifact) {
        const name = group ? `${group}:${artifact}` : artifact;
        (scope === "test" ? devDependencies : dependencies)[name] = version;
      }
    }
    const runtimeVersions: Record<string, string> = {};
    const javaVersion =
      /<java\.version>\s*([^<\s]+)\s*<\/java\.version>/.exec(content)?.[1] ??
      /<maven\.compiler\.source>\s*([^<\s]+)\s*<\/maven\.compiler\.source>/.exec(content)?.[1];
    if (javaVersion) {
      runtimeVersions.java = javaVersion;
    }
    const frameworks = new Set<string>();
    addFrameworks("java", { ...dependencies, ...devDependencies }, frameworks);
    const projectName = /<artifactId>\s*([^<\s]+)\s*<\/artifactId>/.exec(content)?.[1];
    signals.push({
      ecosystem: "java",
      manifest: "pom.xml",
      packageManager: "maven",
      dependencies,
      devDependencies,
      runtimeVersions,
      frameworks: [...frameworks],
      lockfiles: [],
      ...(projectName ? { projectName } : {})
    });
  }
  for (const gradleFile of ["build.gradle", "build.gradle.kts"]) {
    const gradlePath = path.join(repoPath, gradleFile);
    if (!(await exists(gradlePath))) {
      continue;
    }
    const content = await readFile(gradlePath);
    const dependencies: Record<string, string> = {};
    const devDependencies: Record<string, string> = {};
    for (const match of content.matchAll(
      /(implementation|api|compile|runtimeOnly|testImplementation|testCompile|androidTestImplementation)\s*\(?\s*['"]([^:'"\s]+):([^:'"\s]+)(?::([^'"\s]+))?['"]/g
    )) {
      const config = match[1] ?? "";
      const group = match[2] ?? "";
      const artifact = match[3] ?? "";
      const version = match[4] ?? "*";
      if (group && artifact) {
        (config.startsWith("test") || config.startsWith("androidTest") ? devDependencies : dependencies)[
          `${group}:${artifact}`
        ] = version;
      }
    }
    const runtimeVersions: Record<string, string> = {};
    const javaVersion =
      /sourceCompatibility\s*=\s*['"]?(?:JavaVersion\.VERSION_)?(\d+(?:\.\d+)?)/.exec(content)?.[1] ??
      /JavaLanguageVersion\.of\((\d+)\)/.exec(content)?.[1];
    if (javaVersion) {
      runtimeVersions.java = javaVersion;
    }
    const frameworks = new Set<string>();
    addFrameworks("java", { ...dependencies, ...devDependencies }, frameworks);
    signals.push({
      ecosystem: "java",
      manifest: gradleFile,
      packageManager: "gradle",
      dependencies,
      devDependencies,
      runtimeVersions,
      frameworks: [...frameworks],
      lockfiles: []
    });
    break;
  }
  return signals;
}

async function parseDotnetSignal(repoPath: string): Promise<ManifestSignal | null> {
  const projectFiles = await glob("**/*.csproj", { cwd: repoPath, maxDepth: 4, ignore: SCAN_IGNORE });
  if (projectFiles.length === 0) {
    return null;
  }
  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {};
  const runtimeVersions: Record<string, string> = {};
  let projectName: string | undefined;
  let aspNet = false;
  for (const file of projectFiles) {
    const content = await readFile(file);
    projectName ??= path.basename(file, ".csproj");
    if (/Microsoft\.NET\.Sdk\.Web/i.test(content)) {
      aspNet = true;
    }
    for (const match of content.matchAll(
      /<PackageReference\s+Include="([^"]+)"(?:\s+Version="([^"]+)")?[^>]*\/?>/g
    )) {
      const name = match[1];
      if (name) {
        dependencies[name] = match[2] ?? "*";
      }
    }
    const framework = /<TargetFramework>\s*([^<\s]+)\s*<\/TargetFramework>/.exec(content)?.[1];
    if (framework && !runtimeVersions.dotnet) {
      runtimeVersions.dotnet = framework.replace(/^(netcoreapp|netstandard|net)/i, "");
    }
  }
  const frameworks = new Set<string>();
  addFrameworks("dotnet", dependencies, frameworks);
  if (aspNet) {
    frameworks.add("aspnetcore");
  }
  const lockfile = await glob("**/packages.lock.json", { cwd: repoPath, maxDepth: 4, ignore: SCAN_IGNORE });
  return {
    ecosystem: "dotnet",
    manifest: path.relative(repoPath, projectFiles[0] ?? path.join(repoPath, "project.csproj")).split(path.sep).join("/"),
    packageManager: "nuget",
    dependencies,
    devDependencies,
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: lockfile.length > 0 ? lockfile.map((file) => path.basename(file)) : [],
    ...(projectName ? { projectName } : {})
  };
}

async function parseGemfileSignal(repoPath: string): Promise<ManifestSignal | null> {
  const gemfilePath = path.join(repoPath, "Gemfile");
  if (!(await exists(gemfilePath))) {
    return null;
  }
  const content = await readFile(gemfilePath);
  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {};
  for (const match of content.matchAll(/^\s*gem\s+['"]([^'"]+)['"](?:\s*,\s*['"]([^'"]+)['"])?/gm)) {
    const name = match[1];
    if (!name) {
      continue;
    }
    const version = match[2] ?? "*";
    if (/^(rspec|minitest|capybara|factory_bot|rubocop|simplecov)/i.test(name)) {
      devDependencies[name] = version;
    } else {
      dependencies[name] = version;
    }
  }
  const runtimeVersions: Record<string, string> = {};
  const rubyDirective = /^\s*ruby\s+['"]([^'"]+)['"]/m.exec(content)?.[1];
  if (rubyDirective) {
    runtimeVersions.ruby = rubyDirective;
  }
  const versionFile = path.join(repoPath, ".ruby-version");
  if (await exists(versionFile)) {
    const firstLine = (await readFile(versionFile)).split(/\r?\n/).find((line) => line.trim().length > 0)?.trim();
    if (firstLine) {
      runtimeVersions.ruby = firstLine.replace(/^ruby-/, "");
    }
  }
  const frameworks = new Set<string>();
  addFrameworks("ruby", { ...dependencies, ...devDependencies }, frameworks);
  return {
    ecosystem: "ruby",
    manifest: "Gemfile",
    packageManager: "bundler",
    dependencies,
    devDependencies,
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(repoPath, "Gemfile.lock"))) ? ["Gemfile.lock"] : []
  };
}

async function parseGoModSignal(repoPath: string): Promise<ManifestSignal | null> {
  const goModPath = path.join(repoPath, "go.mod");
  if (!(await exists(goModPath))) {
    return null;
  }
  const content = await readFile(goModPath);
  const dependencies: Record<string, string> = {};
  for (const block of content.matchAll(/require\s*\(([\s\S]*?)\)/g)) {
    for (const line of (block[1] ?? "").split(/\r?\n/)) {
      const clean = line.replace(/\/\/.*$/, "").trim();
      const match = /^(\S+)\s+(\S+)$/.exec(clean);
      if (match?.[1] && match[2]) {
        dependencies[match[1]] = match[2];
      }
    }
  }
  for (const line of content.split(/\r?\n/)) {
    const match = /^require\s+(\S+)\s+(\S+)/.exec(line.trim());
    if (match?.[1] && match[2]) {
      dependencies[match[1]] = match[2];
    }
  }
  const runtimeVersions: Record<string, string> = {};
  const goVersion = /^go\s+(\S+)/m.exec(content)?.[1];
  if (goVersion) {
    runtimeVersions.go = goVersion;
  }
  const moduleName = /^module\s+(\S+)/m.exec(content)?.[1];
  const frameworks = new Set<string>();
  addFrameworks("go", dependencies, frameworks);
  return {
    ecosystem: "go",
    manifest: "go.mod",
    packageManager: "go",
    dependencies,
    devDependencies: {},
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(repoPath, "go.sum"))) ? ["go.sum"] : [],
    ...(moduleName ? { projectName: moduleName } : {})
  };
}

async function parseCargoSignal(repoPath: string): Promise<ManifestSignal | null> {
  const cargoPath = path.join(repoPath, "Cargo.toml");
  if (!(await exists(cargoPath))) {
    return null;
  }
  const parsed = parseTomlDependencySections(await readFile(cargoPath));
  const runtimeVersions: Record<string, string> = {};
  if (parsed.rustVersion) {
    runtimeVersions.rust = parsed.rustVersion;
  }
  const frameworks = new Set<string>();
  addFrameworks("rust", { ...parsed.deps, ...parsed.devDeps }, frameworks);
  return {
    ecosystem: "rust",
    manifest: "Cargo.toml",
    packageManager: "cargo",
    dependencies: parsed.deps,
    devDependencies: parsed.devDeps,
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(repoPath, "Cargo.lock"))) ? ["Cargo.lock"] : [],
    ...(parsed.name ? { projectName: parsed.name } : {})
  };
}

/**
 * Detects all project manifest files in a repository and extracts dependency,
 * runtime, framework, and package manager signals. Any combination of
 * ecosystems may be returned.
 */
export async function detectManifests(repoPath: string): Promise<ManifestSignal[]> {
  const signals: ManifestSignal[] = [];
  if (await exists(path.join(repoPath, "package.json"))) {
    signals.push(await parsePackageJsonSignal(repoPath));
  }
  if (await exists(path.join(repoPath, "composer.json"))) {
    signals.push(await parseComposerSignal(repoPath));
  }
  signals.push(...(await parsePythonSignals(repoPath)));
  signals.push(...(await parseJavaSignals(repoPath)));
  const dotnet = await parseDotnetSignal(repoPath);
  if (dotnet) {
    signals.push(dotnet);
  }
  const ruby = await parseGemfileSignal(repoPath);
  if (ruby) {
    signals.push(ruby);
  }
  const go = await parseGoModSignal(repoPath);
  if (go) {
    signals.push(go);
  }
  const rust = await parseCargoSignal(repoPath);
  if (rust) {
    signals.push(rust);
  }
  return signals;
}
