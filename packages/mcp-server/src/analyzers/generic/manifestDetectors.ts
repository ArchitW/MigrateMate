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
  "**/vendor_old/**",
  "**/vendor-old/**",
  "**/old_vendor/**",
  "**/*_old/**",
  "**/*.bak/**",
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

function parseQuotedArrayItems(block: string): Record<string, string> {
  const deps: Record<string, string> = {};
  for (const match of block.matchAll(/["']([^"']+)["']/g)) {
    const parsed = parseRequirementLine(match[1] ?? "");
    if (parsed) {
      deps[parsed.name] = parsed.version;
    }
  }
  return deps;
}

function parsePyprojectDependencies(content: string): {
  deps: Record<string, string>;
  devDeps: Record<string, string>;
  requiresPython?: string;
} {
  const deps: Record<string, string> = {};
  const devDeps: Record<string, string> = {};
  let section = "";
  let inArray: "deps" | "dev" | null = null;
  let arrayBuffer = "";
  let requiresPython: string | undefined;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (inArray) {
      arrayBuffer += `\n${line}`;
      if (line.includes("]")) {
        Object.assign(inArray === "dev" ? devDeps : deps, parseQuotedArrayItems(arrayBuffer));
        inArray = null;
        arrayBuffer = "";
      }
      continue;
    }
    const heading = /^\[([^\]]+)\]$/.exec(line);
    if (heading?.[1]) {
      section = heading[1].trim();
      continue;
    }
    if (section === "project") {
      const pyMatch = /^requires-python\s*=\s*["']([^"']+)["']/.exec(line);
      if (pyMatch?.[1]) {
        requiresPython = pyMatch[1];
        continue;
      }
    }
    const isProjectDeps = section === "project" && /^dependencies\s*=\s*\[/.test(line);
    const isDevGroup =
      (section === "dependency-groups" || section === "project.optional-dependencies") &&
      /^[A-Za-z0-9_-]+\s*=\s*\[/.test(line);
    if (isProjectDeps || isDevGroup) {
      const target = isDevGroup ? "dev" : "deps";
      if (line.includes("]")) {
        Object.assign(target === "dev" ? devDeps : deps, parseQuotedArrayItems(line));
      } else {
        inArray = target;
        arrayBuffer = line;
      }
    }
  }
  return {
    deps,
    devDeps,
    ...(requiresPython ? { requiresPython } : {})
  };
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
    if (current === "package" || current === "workspace.package") {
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
    const isDep =
      current === "dependencies" ||
      current.startsWith("dependencies.") ||
      current === "workspace.dependencies" ||
      current.startsWith("workspace.dependencies.");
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

function relativePosix(root: string, filePath: string): string {
  return path.relative(root, filePath).split(path.sep).join("/");
}

async function parsePackageJsonSignal(repoPath: string, manifestRel = "package.json"): Promise<ManifestSignal> {
  const fullPath = path.join(repoPath, manifestRel);
  const baseDir = path.dirname(fullPath);
  const parsed = parseJson<Record<string, unknown>>(await readFile(fullPath));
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
      if (await exists(path.join(baseDir, file))) {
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
    manifest: manifestRel,
    ...(packageManager !== "unknown" ? { packageManager } : {}),
    dependencies,
    devDependencies,
    runtimeVersions: engines.node ? { node: engines.node } : {},
    frameworks: [...frameworks],
    lockfiles,
    ...(typeof parsed.name === "string" ? { projectName: parsed.name } : {})
  };
}

async function parseComposerSignal(repoPath: string, manifestRel = "composer.json"): Promise<ManifestSignal> {
  const fullPath = path.join(repoPath, manifestRel);
  const baseDir = path.dirname(fullPath);
  const parsed = parseJson<Record<string, unknown>>(await readFile(fullPath));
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
    manifest: manifestRel,
    packageManager: "composer",
    dependencies,
    devDependencies,
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(baseDir, "composer.lock"))) ? ["composer.lock"] : [],
    ...(typeof parsed.name === "string" ? { projectName: parsed.name } : {})
  };
}

async function parsePythonSignalsForDir(repoPath: string, baseDir: string): Promise<ManifestSignal[]> {
  const signals: ManifestSignal[] = [];
  const requirementsPath = path.join(baseDir, "requirements.txt");
  if (await exists(requirementsPath)) {
    const dependencies = parseRequirements(await readFile(requirementsPath));
    const frameworks = new Set<string>();
    addFrameworks("python", dependencies, frameworks);
    signals.push({
      ecosystem: "python",
      manifest: relativePosix(repoPath, requirementsPath),
      packageManager: "pip",
      dependencies,
      devDependencies: {},
      runtimeVersions: {},
      frameworks: [...frameworks],
      lockfiles: []
    });
  }
  const pyprojectPath = path.join(baseDir, "pyproject.toml");
  if (await exists(pyprojectPath)) {
    const content = await readFile(pyprojectPath);
    const poetryDeps = parsePoetryDependencies(content);
    const pep621 = parsePyprojectDependencies(content);
    const runtimeVersions: Record<string, string> = {};
    if (poetryDeps.python) {
      runtimeVersions.python = poetryDeps.python;
      delete poetryDeps.python;
    } else if (pep621.requiresPython) {
      runtimeVersions.python = pep621.requiresPython;
    }
    const dependencies = { ...pep621.deps, ...poetryDeps };
    const devDependencies = pep621.devDeps;
    const lockfiles: string[] = [];
    let packageManager: PackageManager = content.includes("[tool.poetry]") ? "poetry" : "pip";
    if ((await exists(path.join(baseDir, "poetry.lock"))) || (await exists(path.join(repoPath, "poetry.lock")))) {
      lockfiles.push("poetry.lock");
      packageManager = "poetry";
    }
    if ((await exists(path.join(baseDir, "uv.lock"))) || (await exists(path.join(repoPath, "uv.lock")))) {
      lockfiles.push("uv.lock");
      packageManager = "uv";
    }
    const frameworks = new Set<string>();
    addFrameworks("python", { ...dependencies, ...devDependencies }, frameworks);
    signals.push({
      ecosystem: "python",
      manifest: relativePosix(repoPath, pyprojectPath),
      packageManager,
      dependencies,
      devDependencies,
      runtimeVersions,
      frameworks: [...frameworks],
      lockfiles
    });
  }
  const pipfilePath = path.join(baseDir, "Pipfile");
  if (await exists(pipfilePath)) {
    const { deps, devDeps } = parsePipfile(await readFile(pipfilePath));
    const frameworks = new Set<string>();
    addFrameworks("python", { ...deps, ...devDeps }, frameworks);
    signals.push({
      ecosystem: "python",
      manifest: relativePosix(repoPath, pipfilePath),
      packageManager: "pipenv",
      dependencies: deps,
      devDependencies: devDeps,
      runtimeVersions: {},
      frameworks: [...frameworks],
      lockfiles: (await exists(path.join(baseDir, "Pipfile.lock"))) ? ["Pipfile.lock"] : []
    });
  }
  const setupPath = path.join(baseDir, "setup.py");
  if ((await exists(setupPath)) && signals.length === 0) {
    signals.push({
      ecosystem: "python",
      manifest: relativePosix(repoPath, setupPath),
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

function parsePomProperties(content: string): Record<string, string> {
  const properties: Record<string, string> = {};
  const block = /<properties>([\s\S]*?)<\/properties>/.exec(content)?.[1];
  if (!block) {
    return properties;
  }
  for (const match of block.matchAll(/<([A-Za-z0-9_.-]+)>\s*([^<]+?)\s*<\/\1>/g)) {
    if (match[1] && match[2]) {
      properties[match[1]] = match[2].trim();
    }
  }
  return properties;
}

function resolvePomVersion(raw: string | undefined, properties: Record<string, string>): string {
  if (!raw) {
    return "*";
  }
  const ref = /^\$\{([^}]+)\}$/.exec(raw.trim());
  if (ref?.[1] && properties[ref[1]]) {
    return properties[ref[1]] as string;
  }
  return raw;
}

function parseGradleManagedVersions(content: string): Record<string, string> {
  const versions: Record<string, string> = {};
  for (const match of content.matchAll(/dependencySet\s*\(\s*["']([^:"'\s]+):([^"'\s]+)["']\s*\)\s*\{([\s\S]*?)\}/g)) {
    const group = match[1];
    const version = match[2];
    const body = match[3] ?? "";
    if (!group || !version) {
      continue;
    }
    for (const entry of body.matchAll(/entry\s*\(\s*["']([^"'\s]+)["']\s*\)/g)) {
      if (entry[1]) {
        versions[`${group}:${entry[1]}`] = version;
      }
    }
  }
  for (const match of content.matchAll(/dependency\s*\(\s*["']([^:"'\s]+):([^:"'\s]+):([^"'\s]+)["']\s*\)/g)) {
    if (match[1] && match[2] && match[3]) {
      versions[`${match[1]}:${match[2]}`] = match[3];
    }
  }
  return versions;
}

async function parseJavaSignalsForDir(repoPath: string, baseDir: string): Promise<ManifestSignal[]> {
  const signals: ManifestSignal[] = [];
  const pomPath = path.join(baseDir, "pom.xml");
  if (await exists(pomPath)) {
    const content = await readFile(pomPath);
    const properties = parsePomProperties(content);
    const dependencies: Record<string, string> = {};
    const devDependencies: Record<string, string> = {};
    for (const match of content.matchAll(/<dependency>([\s\S]*?)<\/dependency>/g)) {
      const block = match[1] ?? "";
      const artifact = /<artifactId>\s*([^<\s]+)\s*<\/artifactId>/.exec(block)?.[1];
      const group = /<groupId>\s*([^<\s]+)\s*<\/groupId>/.exec(block)?.[1];
      const rawVersion = /<version>\s*([^<\s]+)\s*<\/version>/.exec(block)?.[1];
      const version = resolvePomVersion(rawVersion, properties);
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
      manifest: relativePosix(repoPath, pomPath),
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
    const gradlePath = path.join(baseDir, gradleFile);
    if (!(await exists(gradlePath))) {
      continue;
    }
    const content = await readFile(gradlePath);
    const managedVersions = parseGradleManagedVersions(content);
    const dependencies: Record<string, string> = {};
    const devDependencies: Record<string, string> = {};
    for (const match of content.matchAll(
      /(implementation|api|compile|compileOnly|annotationProcessor|runtimeOnly|testImplementation|testCompile|testCompileOnly|testAnnotationProcessor|androidTestImplementation)\s*\(?\s*['"]([^:'"\s]+):([^:'"\s]+)(?::([^'"\s]+))?['"]/g
    )) {
      const config = match[1] ?? "";
      const group = match[2] ?? "";
      const artifact = match[3] ?? "";
      const key = `${group}:${artifact}`;
      const version = match[4] ?? managedVersions[key] ?? "*";
      if (group && artifact) {
        (config.startsWith("test") || config.startsWith("androidTest") ? devDependencies : dependencies)[key] = version;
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
      manifest: relativePosix(repoPath, gradlePath),
      packageManager: "gradle",
      dependencies,
      devDependencies,
      runtimeVersions,
      frameworks: [...frameworks],
      lockfiles: []
    });
    break;
  }
  const sbtPath = path.join(baseDir, "build.sbt");
  if (await exists(sbtPath)) {
    const content = await readFile(sbtPath);
    const dependencies: Record<string, string> = {};
    for (const match of content.matchAll(/["']([^"'\s]+)["']\s*%{1,2}\s*["']([^"'\s]+)["']\s*%\s*["']([^"'\s]+)["']/g)) {
      if (match[1] && match[2] && match[3]) {
        dependencies[`${match[1]}:${match[2]}`] = match[3];
      }
    }
    const scalaVersion = /scalaVersion\s*:=\s*["']([^"']+)["']/.exec(content)?.[1];
    signals.push({
      ecosystem: "java",
      manifest: relativePosix(repoPath, sbtPath),
      packageManager: "sbt",
      dependencies,
      devDependencies: {},
      runtimeVersions: scalaVersion ? { scala: scalaVersion } : {},
      frameworks: [],
      lockfiles: []
    });
  }
  const projectCljPath = path.join(baseDir, "project.clj");
  if (await exists(projectCljPath)) {
    const content = await readFile(projectCljPath);
    const dependencies: Record<string, string> = {};
    const depsBlock = /:dependencies\s*\[([\s\S]*?)\](?=\s*:|\s*\))/.exec(content)?.[1] ?? "";
    for (const match of depsBlock.matchAll(/\[\s*([^\s\]]+)\s+["']([^"']+)["']\s*\]/g)) {
      if (match[1] && match[2]) {
        dependencies[match[1]] = match[2];
      }
    }
    const projectName = /\(defproject\s+([^\s]+)/.exec(content)?.[1];
    signals.push({
      ecosystem: "java",
      manifest: relativePosix(repoPath, projectCljPath),
      packageManager: "leiningen",
      dependencies,
      devDependencies: {},
      runtimeVersions: {},
      frameworks: [],
      lockfiles: [],
      ...(projectName ? { projectName } : {})
    });
  }
  return signals;
}

async function parseDotnetSignal(repoPath: string): Promise<ManifestSignal | null> {
  const projectFiles = await glob("**/*.{csproj,fsproj,vbproj}", { cwd: repoPath, maxDepth: 4, ignore: SCAN_IGNORE });
  if (projectFiles.length === 0) {
    return null;
  }
  const centralVersions: Record<string, string> = {};
  for (const packagesProps of await glob("**/Directory.Packages.props", { cwd: repoPath, maxDepth: 3, ignore: SCAN_IGNORE })) {
    const content = await readFile(packagesProps);
    for (const match of content.matchAll(/<PackageVersion\s+Include="([^"]+)"\s+Version="([^"]+)"[^>]*\/?>/g)) {
      if (match[1] && match[2]) {
        centralVersions[match[1]] = match[2];
      }
    }
  }
  const dependencies: Record<string, string> = {};
  const devDependencies: Record<string, string> = {};
  const runtimeVersions: Record<string, string> = {};
  for (const buildProps of await glob("**/Directory.Build.props", { cwd: repoPath, maxDepth: 3, ignore: SCAN_IGNORE })) {
    const content = await readFile(buildProps);
    const framework = /<TargetFrameworks?>\s*([^<\s;]+)/.exec(content)?.[1];
    if (framework && !runtimeVersions.dotnet) {
      runtimeVersions.dotnet = framework.replace(/^(netcoreapp|netstandard|net)/i, "");
    }
  }
  let projectName: string | undefined;
  let aspNet = false;
  for (const file of projectFiles) {
    const content = await readFile(file);
    projectName ??= path.basename(file).replace(/\.(csproj|fsproj|vbproj)$/i, "");
    if (/Microsoft\.NET\.Sdk\.Web/i.test(content)) {
      aspNet = true;
    }
    for (const match of content.matchAll(
      /<PackageReference\s+Include="([^"]+)"(?:\s+Version="([^"]+)")?[^>]*\/?>/g
    )) {
      const name = match[1];
      if (name) {
        dependencies[name] = match[2] ?? centralVersions[name] ?? "*";
      }
    }
    const framework = /<TargetFrameworks?>\s*([^<\s;]+)/.exec(content)?.[1];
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

async function parseGemfileSignal(repoPath: string, manifestRel = "Gemfile"): Promise<ManifestSignal | null> {
  const gemfilePath = path.join(repoPath, manifestRel);
  if (!(await exists(gemfilePath))) {
    return null;
  }
  const baseDir = path.dirname(gemfilePath);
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
  const versionFile = path.join(baseDir, ".ruby-version");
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
    manifest: manifestRel,
    packageManager: "bundler",
    dependencies,
    devDependencies,
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(baseDir, "Gemfile.lock"))) ? ["Gemfile.lock"] : []
  };
}

async function parseGoModSignal(repoPath: string, manifestRel = "go.mod"): Promise<ManifestSignal | null> {
  const goModPath = path.join(repoPath, manifestRel);
  if (!(await exists(goModPath))) {
    return null;
  }
  const baseDir = path.dirname(goModPath);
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
    manifest: manifestRel,
    packageManager: "go",
    dependencies,
    devDependencies: {},
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(baseDir, "go.sum"))) ? ["go.sum"] : [],
    ...(moduleName ? { projectName: moduleName } : {})
  };
}

async function parseCargoSignal(repoPath: string, manifestRel = "Cargo.toml"): Promise<ManifestSignal | null> {
  const cargoPath = path.join(repoPath, manifestRel);
  if (!(await exists(cargoPath))) {
    return null;
  }
  const baseDir = path.dirname(cargoPath);
  const parsed = parseTomlDependencySections(await readFile(cargoPath));
  const runtimeVersions: Record<string, string> = {};
  if (parsed.rustVersion) {
    runtimeVersions.rust = parsed.rustVersion;
  }
  const frameworks = new Set<string>();
  addFrameworks("rust", { ...parsed.deps, ...parsed.devDeps }, frameworks);
  return {
    ecosystem: "rust",
    manifest: manifestRel,
    packageManager: "cargo",
    dependencies: parsed.deps,
    devDependencies: parsed.devDeps,
    runtimeVersions,
    frameworks: [...frameworks],
    lockfiles: (await exists(path.join(baseDir, "Cargo.lock"))) ? ["Cargo.lock"] : [],
    ...(parsed.name ? { projectName: parsed.name } : {})
  };
}

/**
 * Detects all project manifest files in a repository (at root or in nested
 * subprojects up to depth 3) and extracts dependency, runtime, framework, and
 * package manager signals.
 */
function hasComposerPathRepositories(parsed: Record<string, unknown>): boolean {
  const repos = parsed.repositories;
  if (!Array.isArray(repos)) {
    return false;
  }
  return repos.some(
    (entry) => typeof entry === "object" && entry !== null && (entry as Record<string, unknown>).type === "path"
  );
}

export async function detectManifests(repoPath: string): Promise<ManifestSignal[]> {
  const signals: ManifestSignal[] = [];

  for (const file of await glob("**/package.json", { cwd: repoPath, maxDepth: 3, ignore: SCAN_IGNORE })) {
    signals.push(await parsePackageJsonSignal(repoPath, relativePosix(repoPath, file)));
  }
  const composerFiles = (await glob("**/composer.json", { cwd: repoPath, maxDepth: 3, ignore: SCAN_IGNORE })).map(
    (file) => relativePosix(repoPath, file)
  );
  const hasRootComposer = composerFiles.includes("composer.json");
  let rootComposerUsesPathRepos = false;
  if (hasRootComposer) {
    const rootComposerParsed = parseJson<Record<string, unknown>>(await readFile(path.join(repoPath, "composer.json")));
    rootComposerUsesPathRepos = hasComposerPathRepositories(rootComposerParsed);
  }
  for (const manifestRel of composerFiles) {
    if (hasRootComposer && !rootComposerUsesPathRepos && manifestRel.includes("/")) {
      const nestedParsed = parseJson<Record<string, unknown>>(await readFile(path.join(repoPath, manifestRel)));
      if (nestedParsed.type === "library") {
        // Ignore bundled third-party Composer libraries checked in alongside a root application manifest.
        continue;
      }
    }
    signals.push(await parseComposerSignal(repoPath, manifestRel));
  }

  const pyDirs = new Set<string>();
  for (const file of await glob("**/{requirements.txt,pyproject.toml,Pipfile,setup.py}", {
    cwd: repoPath,
    maxDepth: 3,
    ignore: SCAN_IGNORE
  })) {
    pyDirs.add(path.dirname(file));
  }
  for (const dir of [...pyDirs].sort()) {
    signals.push(...(await parsePythonSignalsForDir(repoPath, dir)));
  }

  const javaDirs = new Set<string>();
  for (const file of await glob("**/{pom.xml,build.gradle,build.gradle.kts,build.sbt,project.clj}", {
    cwd: repoPath,
    maxDepth: 3,
    ignore: SCAN_IGNORE
  })) {
    javaDirs.add(path.dirname(file));
  }
  for (const dir of [...javaDirs].sort()) {
    signals.push(...(await parseJavaSignalsForDir(repoPath, dir)));
  }

  const dotnet = await parseDotnetSignal(repoPath);
  if (dotnet) {
    signals.push(dotnet);
  }
  for (const file of await glob("**/Gemfile", { cwd: repoPath, maxDepth: 3, ignore: SCAN_IGNORE })) {
    const ruby = await parseGemfileSignal(repoPath, relativePosix(repoPath, file));
    if (ruby) {
      signals.push(ruby);
    }
  }
  for (const file of await glob("**/go.mod", { cwd: repoPath, maxDepth: 3, ignore: SCAN_IGNORE })) {
    const go = await parseGoModSignal(repoPath, relativePosix(repoPath, file));
    if (go) {
      signals.push(go);
    }
  }
  for (const file of await glob("**/Cargo.toml", { cwd: repoPath, maxDepth: 3, ignore: SCAN_IGNORE })) {
    const rust = await parseCargoSignal(repoPath, relativePosix(repoPath, file));
    if (rust) {
      signals.push(rust);
    }
  }
  return signals;
}
