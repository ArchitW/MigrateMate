import path from "node:path";
import { detectCi } from "../javascript/ciDetector.js";
import { detectDocker } from "../javascript/dockerDetector.js";
import type { CiAnalysis, DockerAnalysis, PackageManager, TestAnalysis, TestConfidence } from "../types.js";
import { exists, glob, readFile } from "../../utils/fs.js";
import type { ManifestSignal } from "./manifestDetectors.js";

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "javascript",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".py": "python",
  ".java": "java",
  ".kt": "kotlin",
  ".kts": "kotlin",
  ".scala": "scala",
  ".groovy": "groovy",
  ".php": "php",
  ".cs": "csharp",
  ".vb": "vb",
  ".fs": "fsharp",
  ".fsx": "fsharp",
  ".rb": "ruby",
  ".go": "go",
  ".rs": "rust",
  ".swift": "swift",
  ".dart": "dart",
  ".c": "c",
  ".h": "c",
  ".cpp": "cpp",
  ".cc": "cpp",
  ".cxx": "cpp",
  ".hpp": "cpp",
  ".clj": "clojure",
  ".cljs": "clojure",
  ".ex": "elixir",
  ".exs": "elixir",
  ".zig": "zig",
  ".hs": "haskell",
  ".pl": "perl",
  ".lua": "lua",
  ".raku": "raku",
  ".erl": "erlang",
  ".ml": "ocaml",
  ".f": "fortran",
  ".f90": "fortran",
  ".adb": "ada",
  ".ads": "ada",
  ".cbl": "cobol",
  ".cob": "cobol",
  ".m": "objc",
  ".pas": "pascal",
  ".d": "d",
  ".jl": "julia",
  ".nim": "nim",
  ".lisp": "lisp",
  ".scm": "scheme",
  ".tcl": "tcl",
  ".xslt": "xslt",
  ".sql": "sql",
  ".sh": "shell",
  ".bash": "shell"
};

const LANGUAGE_IGNORE = [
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
  "**/__pycache__/**",
  "**/coverage/**",
  "**/.next/**"
];

const TEST_FILE_PATTERNS = [
  "**/*.test.js",
  "**/*.test.ts",
  "**/*.spec.js",
  "**/*.spec.ts",
  "**/__tests__/**",
  "**/test_*.py",
  "**/*_test.py",
  "**/tests.py",
  "**/tests/**",
  "**/test/**",
  "**/*Test.php",
  "**/*Test.java",
  "**/*Tests.java",
  "**/*Test.kt",
  "**/*Tests.kt",
  "**/*Test.scala",
  "**/*Spec.scala",
  "**/*Test*.cs",
  "**/*Test*.vb",
  "**/*Test*.fs",
  "**/*_test.dart",
  "**/*Tests.swift",
  "**/spec/**",
  "**/*_spec.rb",
  "**/*_test.go"
];

const TEST_FRAMEWORK_DEPENDENCIES: Record<string, string> = {
  jest: "jest",
  vitest: "vitest",
  mocha: "mocha",
  jasmine: "jasmine",
  ava: "ava",
  cypress: "cypress",
  playwright: "playwright",
  "@playwright/test": "playwright",
  pytest: "pytest",
  "pytest-cov": "pytest",
  behave: "behave",
  "phpunit/phpunit": "phpunit",
  "junit:junit": "junit",
  "org.junit.jupiter:junit-jupiter": "junit",
  "io.cucumber:cucumber-java": "cucumber",
  cucumber: "cucumber",
  kotest: "kotest",
  spock: "spock",
  testng: "testng",
  mockito: "mockito",
  xunit: "xunit",
  nunit: "nunit",
  mstest: "mstest",
  "microsoft.net.test.sdk": "mstest",
  rspec: "rspec",
  minitest: "minitest",
  capybara: "capybara",
  "github.com/stretchr/testify": "testify",
  "github.com/cucumber/godog": "godog"
};

const COVERAGE_DEPENDENCIES = new Set([
  "jest",
  "vitest",
  "nyc",
  "c8",
  "pytest-cov",
  "coverage",
  "simplecov",
  "jacoco"
]);

const BUILD_TOOL_DEPENDENCIES = new Set(["typescript", "webpack", "vite", "rollup", "babel", "esbuild", "tsup", "@babel/core"]);

/**
 * Detects languages by file extension. Returns sorted language names such as
 * "javascript", "python", or "php".
 */
export async function detectLanguages(repoPath: string): Promise<string[]> {
  const files = await glob("**/*", { cwd: repoPath, maxDepth: 8, ignore: LANGUAGE_IGNORE });
  const languages = new Set<string>();
  for (const file of files) {
    const base = path.basename(file).toLowerCase();
    if (base.endsWith(".gradle.kts")) {
      continue;
    }
    const extension = path.extname(file).toLowerCase();
    const language = LANGUAGE_BY_EXTENSION[extension];
    if (language) {
      languages.add(language);
    }
  }
  return [...languages].sort();
}

/**
 * Reads runtime version files such as .python-version and .ruby-version.
 */
export async function detectRuntimeVersionFiles(repoPath: string): Promise<Record<string, { version: string; source: string }>> {
  const candidates: Array<{ file: string; runtime: string }> = [
    { file: ".python-version", runtime: "python" },
    { file: ".ruby-version", runtime: "ruby" },
    { file: ".java-version", runtime: "java" },
    { file: ".node-version", runtime: "node" },
    { file: ".nvmrc", runtime: "node" }
  ];
  const result: Record<string, { version: string; source: string }> = {};
  for (const candidate of candidates) {
    const filePath = path.join(repoPath, candidate.file);
    if (!(await exists(filePath))) {
      continue;
    }
    const firstLine = (await readFile(filePath)).split(/\r?\n/).find((line) => line.trim().length > 0)?.trim();
    if (firstLine) {
      result[candidate.runtime] = { version: firstLine.replace(/^(python|ruby|node)-/i, ""), source: candidate.file };
    }
  }
  const runtimeTxt = path.join(repoPath, "runtime.txt");
  if (await exists(runtimeTxt)) {
    const firstLine = (await readFile(runtimeTxt)).split(/\r?\n/).find((line) => line.trim().length > 0)?.trim();
    if (firstLine) {
      result.python = { version: firstLine.replace(/^python-/, ""), source: "runtime.txt" };
    }
  }
  return result;
}

/**
 * Detects tests, test frameworks, test files, and coverage signals for any
 * ecosystem using manifest dependencies and common test file patterns.
 */
export async function detectGenericTests(
  repoPath: string,
  allDependencies: Record<string, string>,
  manifests: string[] = []
): Promise<TestAnalysis> {
  const frameworks = new Set<string>();
  const lowerNames = Object.keys(allDependencies).map((name) => name.toLowerCase());
  for (const [dependency, framework] of Object.entries(TEST_FRAMEWORK_DEPENDENCIES)) {
    const matched = lowerNames.some(
      (name) => name === dependency || name.startsWith(`${dependency}:`) || name.includes(`:${dependency}-`) || name.endsWith(`/${dependency}`)
    );
    if (matched) {
      frameworks.add(framework);
    }
  }
  if (lowerNames.some((name) => /^org\.springframework\.boot:spring-boot-starter-.*test$/.test(name))) {
    frameworks.add("junit");
  }
  const testScripts: string[] = [];
  const fileSet = new Set<string>();
  for (const pattern of TEST_FILE_PATTERNS) {
    const matches = await glob(pattern, { cwd: repoPath, maxDepth: 8, ignore: LANGUAGE_IGNORE });
    for (const match of matches) {
      fileSet.add(path.resolve(match));
    }
  }
  const rustFiles = await glob("**/*.rs", { cwd: repoPath, maxDepth: 8, ignore: LANGUAGE_IGNORE });
  for (const rustFile of rustFiles) {
    const content = await readFile(rustFile);
    if (/#\[cfg\(test\)\]/.test(content) || /#\[test\]/.test(content)) {
      fileSet.add(path.resolve(rustFile));
      frameworks.add("cargo test");
    }
  }
  if ([...fileSet].some((file) => file.endsWith("_test.go"))) {
    frameworks.add("go test");
  }
  const hasFramework = frameworks.size > 0;
  const hasFiles = fileSet.size > 0;
  const lowerAll = lowerNames.join(" ");
  let coverageDetected = [...COVERAGE_DEPENDENCIES].some((name) => lowerAll.includes(name));
  if (!coverageDetected) {
    for (const file of [".coveragerc", ".nycrc", "coverage.xml", "coverage"]) {
      if (await exists(path.join(repoPath, file))) {
        coverageDetected = true;
        break;
      }
    }
  }
  if (!coverageDetected) {
    for (const manifest of manifests) {
      if (manifest.endsWith("build.gradle") || manifest.endsWith("build.gradle.kts") || manifest.endsWith("pom.xml")) {
        const manifestPath = path.join(repoPath, manifest);
        if ((await exists(manifestPath)) && /\bjacoco\b/i.test(await readFile(manifestPath))) {
          coverageDetected = true;
          break;
        }
      }
    }
  }
  let confidence: TestConfidence = "none";
  if (hasFramework || hasFiles || testScripts.length > 0) {
    confidence = hasFramework && hasFiles ? "high" : hasFiles || hasFramework ? "medium" : "low";
  }
  return {
    detected: hasFramework || hasFiles,
    frameworks: [...frameworks],
    testScripts,
    testFiles: fileSet.size,
    coverageDetected,
    confidence
  };
}

/**
 * Detects build tools and package managers for generic ecosystems.
 */
export function detectGenericBuildTools(signals: ManifestSignal[], allDependencies: Record<string, string>): string[] {
  const tools = new Set<string>();
  const managerTools: Partial<Record<PackageManager, string>> = {
    maven: "maven",
    gradle: "gradle",
    sbt: "sbt",
    leiningen: "leiningen",
    cargo: "cargo",
    composer: "composer",
    go: "go",
    nuget: "msbuild",
    bundler: "bundler",
    poetry: "poetry",
    pipenv: "pipenv",
    pip: "pip",
    uv: "uv"
  };
  for (const signal of signals) {
    if (signal.packageManager && managerTools[signal.packageManager]) {
      tools.add(managerTools[signal.packageManager] as string);
    }
  }
  for (const dependency of Object.keys(allDependencies)) {
    if (BUILD_TOOL_DEPENDENCIES.has(dependency) && dependency !== "typescript") {
      tools.add(dependency === "@babel/core" ? "babel" : dependency);
    }
  }
  return [...tools].sort();
}

export async function detectGenericCi(repoPath: string): Promise<CiAnalysis> {
  return detectCi(repoPath);
}

export async function detectGenericDocker(repoPath: string): Promise<DockerAnalysis> {
  return detectDocker(repoPath);
}
