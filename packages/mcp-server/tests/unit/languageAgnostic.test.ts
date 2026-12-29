import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeRepository } from "../../src/analyzers/analyzeRepository.js";
import { RecipeCache } from "../../src/recipes/recipeCache.js";
import type { RecipeSource } from "../../src/recipes/recipeSource.js";
import type { RecipeIndex } from "../../src/recipes/recipeTypes.js";
import type { GitRunner } from "../../src/skills/skillPullRequest.js";
import { handleRecommendRecipes } from "../../src/tools/recommendRecipes.js";
import { handleScaffoldSkill } from "../../src/tools/scaffoldSkill.js";
import { handleSearchRecipes } from "../../src/tools/searchRecipes.js";
import { handleSubmitSkillPr } from "../../src/tools/submitSkillPr.js";
import {
  recommendRecipesInputSchema,
  scaffoldSkillInputSchema,
  searchRecipesInputSchema,
  submitSkillPrInputSchema
} from "../../src/tools/schemas.js";
import { ERROR_CODES, MigrateMateError } from "../../src/utils/errors.js";

const rootDir = fileURLToPath(new URL("../../../..", import.meta.url));
let tempRoot: string;
let jsIndexJson: string;
let jsIndex: RecipeIndex;
const originalCacheEnv = process.env.MIGRATEMATE_CACHE_DIR;
const originalGithubToken = process.env.GITHUB_TOKEN;
const originalGhToken = process.env.GH_TOKEN;

const failingSource: RecipeSource = {
  getIndex: vi.fn().mockRejectedValue(new MigrateMateError(ERROR_CODES.GITHUB_RAW_FETCH_FAILED, "no index")),
  getRecipe: vi.fn().mockRejectedValue(new MigrateMateError(ERROR_CODES.RECIPE_DOWNLOAD_FAILED, "no recipe"))
};

async function createRepo(prefix: string, files: Record<string, string>): Promise<string> {
  const repoPath = await mkdtemp(path.join(tempRoot, `${prefix}-`));
  for (const [relativePath, content] of Object.entries(files)) {
    const target = path.join(repoPath, ...relativePath.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
  return repoPath;
}

function phpRepo(): Promise<string> {
  return createRepo("php-repo", {
    "composer.json": JSON.stringify(
      {
        name: "acme/php-app",
        require: { php: "^7.4", "laravel/framework": "^6.0" },
        "require-dev": { "phpunit/phpunit": "^8.5" }
      },
      null,
      2
    ),
    "src/index.php": "<?php echo 'legacy';\n",
    "tests/ExampleTest.php": "<?php class ExampleTest {}\n"
  });
}

function makeFakeGit() {
  const calls: string[][] = [];
  let addedSkill: string | undefined;
  let addedIndex: RecipeIndex | undefined;
  const git = vi.fn(async (args: string[], options?: { cwd?: string }) => {
    calls.push(args);
    if (args[0] === "config") {
      return { stdout: "", stderr: "" };
    }
    if (args.includes("rev-parse")) {
      return { stdout: "commit-php\n", stderr: "" };
    }
    if (args[0] === "-c" && args.includes("commit")) {
      const cwd = options?.cwd as string;
      addedSkill = await readFile(
        path.join(cwd, "recipes", "php", "libraries", "upgrade-laravel-framework-6-to-10.md"),
        "utf8"
      );
      addedIndex = JSON.parse(await readFile(path.join(cwd, "recipes", "php", "index.json"), "utf8")) as RecipeIndex;
    }
    return { stdout: "", stderr: "" };
  });
  return { git: git as unknown as GitRunner, calls, getAddedSkill: () => addedSkill, getAddedIndex: () => addedIndex };
}

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-lang-"));
  process.env.MIGRATEMATE_CACHE_DIR = path.join(tempRoot, "cache");
  jsIndexJson = await readFile(path.join(rootDir, "recipes", "javascript", "index.json"), "utf8");
  jsIndex = JSON.parse(jsIndexJson) as RecipeIndex;
});

beforeEach(async () => {
  await rm(process.env.MIGRATEMATE_CACHE_DIR ?? "", { recursive: true, force: true });
  delete process.env.GITHUB_TOKEN;
  delete process.env.GH_TOKEN;
});

afterAll(async () => {
  if (originalCacheEnv === undefined) {
    delete process.env.MIGRATEMATE_CACHE_DIR;
  } else {
    process.env.MIGRATEMATE_CACHE_DIR = originalCacheEnv;
  }
  if (originalGithubToken !== undefined) {
    process.env.GITHUB_TOKEN = originalGithubToken;
  }
  if (originalGhToken !== undefined) {
    process.env.GH_TOKEN = originalGhToken;
  }
  await rm(tempRoot, { recursive: true, force: true });
});

describe("language-agnostic repository analysis", () => {
  it("analyzes a PHP composer project", async () => {
    const analysis = await analyzeRepository(await phpRepo());
    expect(analysis.ecosystem).toBe("php");
    expect(analysis.ecosystems).toEqual(["php"]);
    expect(analysis.languages).toContain("php");
    expect(analysis.packageManager).toBe("composer");
    expect(analysis.projectName).toBe("acme/php-app");
    expect(analysis.dependencies["laravel/framework"]).toBe("^6.0");
    expect(analysis.devDependencies["phpunit/phpunit"]).toBe("^8.5");
    expect(analysis.frameworks).toContain("laravel");
    expect(analysis.runtime.versions?.php).toBe("^7.4");
    expect(analysis.testing.frameworks).toContain("phpunit");
    expect(analysis.testing.testFiles).toBeGreaterThan(0);
    expect(analysis.testing.detected).toBe(true);
  });

  it("analyzes a Python project", async () => {
    const repoPath = await createRepo("python-repo", {
      "requirements.txt": "django==3.2\npytest==7.4\n",
      "app.py": "print('hi')\n",
      "tests/test_app.py": "def test_ok():\n    assert True\n"
    });
    const analysis = await analyzeRepository(repoPath);
    expect(analysis.ecosystem).toBe("python");
    expect(analysis.ecosystems).toEqual(["python"]);
    expect(analysis.packageManager).toBe("pip");
    expect(analysis.dependencies.django).toBe("==3.2");
    expect(analysis.frameworks).toContain("django");
    expect(analysis.testing.frameworks).toContain("pytest");
    expect(analysis.testing.testFiles).toBeGreaterThan(0);
  });

  it("analyzes a Go project", async () => {
    const repoPath = await createRepo("go-repo", {
      "go.mod": "module example.com/app\n\ngo 1.19\n\nrequire (\n\tgithub.com/gin-gonic/gin v1.7.0\n)\n",
      "main.go": "package main\nfunc main() {}\n"
    });
    const analysis = await analyzeRepository(repoPath);
    expect(analysis.ecosystem).toBe("go");
    expect(analysis.languages).toContain("go");
    expect(analysis.packageManager).toBe("go");
    expect(analysis.runtime.versions?.go).toBe("1.19");
    expect(analysis.dependencies["github.com/gin-gonic/gin"]).toBe("v1.7.0");
    expect(analysis.frameworks).toContain("gin");
    expect(analysis.buildTools).toContain("go");
  });

  it("returns a partial analysis with a warning when no manifest exists", async () => {
    const repoPath = await createRepo("no-manifest", { "app.py": "print('hi')\n" });
    const analysis = await analyzeRepository(repoPath);
    expect(analysis.ecosystem).toBe("python");
    expect(analysis.ecosystems).toEqual(["python"]);
    expect(analysis.languages).toContain("python");
    expect(analysis.dependencies).toEqual({});
    expect(analysis.warnings?.[0]).toContain("No recognized project manifest");
    expect(analysis.risks.map((risk) => risk.id)).toContain("no-project-manifest");
  });
});

describe("language-agnostic tools", () => {
  it("returns a warning and missing skills for PHP when no index exists", async () => {
    const result = await handleRecommendRecipes(
      recommendRecipesInputSchema.parse({ repoPath: await phpRepo() }),
      { source: failingSource }
    );
    expect(result.ecosystems).toEqual(["php"]);
    expect(result.recommendations).toEqual([]);
    expect(result.warnings?.[0]).toContain("No recipe index is available for php");
    expect(result.missingSkills.map((item) => item.dependency)).toEqual([
      "laravel/framework",
      "phpunit/phpunit"
    ]);
  });

  it("merges recommendations from every detected ecosystem", async () => {
    const repoPath = await createRepo("mixed-repo", {
      "package.json": JSON.stringify({
        name: "mixed-app",
        engines: { node: "12.x" },
        dependencies: { request: "2.88.2" },
        scripts: { start: "node index.js" }
      }),
      "composer.json": JSON.stringify({ name: "acme/mixed", require: { "laravel/framework": "^6.0" } })
    });
    const cache = new RecipeCache();
    await cache.writeIndex("javascript", jsIndex);
    const result = await handleRecommendRecipes(
      recommendRecipesInputSchema.parse({ repoPath }),
      { cache, source: failingSource }
    );
    expect(result.ecosystems).toEqual(["javascript", "php"]);
    const ids = result.recommendations.map((item) => item.recipeId);
    expect(ids).toContain("node-12-to-18");
    expect(ids).toContain("replace-request-with-fetch");
    expect(result.warnings?.[0]).toContain("php");
    expect(result.missingSkills.map((item) => item.dependency)).toContain("laravel/framework");
    expect(result.missingSkills.map((item) => item.dependency)).not.toContain("request");
  });

  it("accepts a non-JavaScript ecosystem in recipe library tools", () => {
    expect(searchRecipesInputSchema.parse({ ecosystem: "php", query: "laravel" }).ecosystem).toBe("php");
  });

  it("scaffolds a PHP skill from the template without package.json", async () => {
    const result = await handleScaffoldSkill(
      scaffoldSkillInputSchema.parse({
        repoPath: await phpRepo(),
        dependency: "laravel/framework",
        targetVersion: "10.x"
      }),
      { cache: new RecipeCache(), source: failingSource }
    );
    expect(result.skillId).toBe("upgrade-laravel-framework-6-to-10");
    expect(result.recipePath).toBe("recipes/php/libraries/upgrade-laravel-framework-6-to-10.md");
    expect(result.indexPath).toBe("recipes/php/index.json");
    expect(result.skillMarkdown).toContain("ecosystem: php");
    expect(result.skillMarkdown).toContain("id: upgrade-laravel-framework-6-to-10");
    expect(result.skillMarkdown).toContain("Safely migrate a php project");
    expect(result.skillMarkdown).toContain("- composer.json");
    expect(result.skillMarkdown).toContain("- composer test");
    expect(result.skillMarkdown).toContain("## Research");
    expect(result.indexEntry.path).toBe(result.recipePath);
  });

  it("scaffolds a Python skill when the dependency name has different case", async () => {
    const repoPath = await createRepo("py-repo", {
      "requirements.txt": "Django==3.2.0\npytest==7.4.0\n"
    });
    const result = await handleScaffoldSkill(
      scaffoldSkillInputSchema.parse({
        repoPath,
        dependency: "Django",
        category: "framework",
        targetVersion: "5.0"
      }),
      { cache: new RecipeCache(), source: failingSource }
    );
    expect(result.skillId).toBe("upgrade-django-3-to-5");
    expect(result.recipePath).toBe("recipes/python/framework/upgrade-django-3-to-5.md");
    expect(result.skillMarkdown).toContain("ecosystem: python");
    expect(result.skillMarkdown).toContain("- requirements.txt");
  });

  it("validates and submits a PHP skill with consent and creates a new index", async () => {
    const scaffold = await handleScaffoldSkill(
      scaffoldSkillInputSchema.parse({
        repoPath: await phpRepo(),
        dependency: "laravel/framework",
        targetVersion: "10.x"
      }),
      { cache: new RecipeCache(), source: failingSource }
    );
    const markdown = scaffold.skillMarkdown
      .replace("https://example.com/replace-with-real-source", "https://laravel.com/docs/10.x/upgrade")
      .replace("YYYY-MM-DD", "2026-12-19");

    const unconfirmed = await handleSubmitSkillPr(
      submitSkillPrInputSchema.parse({ skillMarkdown: markdown })
    );
    expect(unconfirmed.status).toBe("consent_required");
    if (unconfirmed.status === "consent_required") {
      expect(unconfirmed.summary.files).toEqual([
        "recipes/php/libraries/upgrade-laravel-framework-6-to-10.md",
        "recipes/php/index.json"
      ]);
    }

    const fake = makeFakeGit();
    const fetchMock = vi.fn(async () =>
      ({
        ok: true,
        status: 201,
        text: async () =>
          JSON.stringify({ html_url: "https://github.com/ArchitW/MigrateMate/pull/60", number: 60 })
      }) as Response
    );
    const result = await handleSubmitSkillPr(
      submitSkillPrInputSchema.parse({ skillMarkdown: markdown, confirmed: true }),
      { git: fake.git, fetch: fetchMock as unknown as typeof fetch, token: "test-token" }
    );
    expect(result.status).toBe("created");
    if (result.status !== "consent_required") {
      expect(result.pullRequest?.number).toBe(60);
      expect(result.branch).toBe("skill/upgrade-laravel-framework-6-to-10");
    }
    expect(fake.getAddedSkill()).toContain("ecosystem: php");
    expect(fake.getAddedIndex()?.ecosystem).toBe("php");
    expect(fake.getAddedIndex()?.recipes.map((entry) => entry.id)).toEqual([
      "upgrade-laravel-framework-6-to-10"
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects a skill whose frontmatter ecosystem differs from the input", async () => {
    const scaffold = await handleScaffoldSkill(
      scaffoldSkillInputSchema.parse({
        repoPath: await phpRepo(),
        dependency: "laravel/framework",
        targetVersion: "10.x"
      }),
      { cache: new RecipeCache(), source: failingSource }
    );
    const markdown = scaffold.skillMarkdown
      .replace("https://example.com/replace-with-real-source", "https://laravel.com/docs/10.x/upgrade")
      .replace("YYYY-MM-DD", "2026-12-19");
    await expect(
      handleSubmitSkillPr(submitSkillPrInputSchema.parse({ skillMarkdown: markdown, ecosystem: "python" }))
    ).rejects.toMatchObject({ code: ERROR_CODES.SKILL_INVALID });
  });

  it("detects nested monorepo manifests, Java dependencySet/jacoco, Rust inline tests, and Kotlin/VB/F#", async () => {
    const monorepo = await createRepo("polyglot-mono", {
      "svc-node/package.json": JSON.stringify({ name: "svc-node", dependencies: { express: "4.18.2" } }),
      "svc-py/requirements.txt": "behave==1.2.6\n",
      "svc-go/go.mod": "module example.com/svc\n\ngo 1.21\n\nrequire github.com/cucumber/godog v0.12.4\n"
    });
    const monoAnalysis = await analyzeRepository(monorepo);
    expect(monoAnalysis.ecosystems).toEqual(["javascript", "python", "go"]);
    expect(monoAnalysis.testing.frameworks).toContain("behave");
    expect(monoAnalysis.testing.frameworks).toContain("godog");

    const javaRepo = await createRepo("java-dual", {
      "pom.xml":
        "<project><artifactId>demo</artifactId><dependencies><dependency><groupId>io.cucumber</groupId><artifactId>cucumber-java</artifactId><version>7.26.0</version><scope>test</scope></dependency></dependencies></project>",
      "build.gradle.kts":
        'plugins { java; jacoco }\ndependencyManagement { dependencies { dependencySet("org.mockito:4.5.1") { entry("mockito-core") } } }\ndependencies { testImplementation("io.cucumber:cucumber-java"); testImplementation("org.mockito:mockito-core") }'
    });
    const javaAnalysis = await analyzeRepository(javaRepo);
    expect(javaAnalysis.devDependencies["io.cucumber:cucumber-java"]).toBe("7.26.0");
    expect(javaAnalysis.devDependencies["org.mockito:mockito-core"]).toBe("4.5.1");
    expect(javaAnalysis.testing.frameworks).toContain("cucumber");
    expect(javaAnalysis.testing.frameworks).toContain("mockito");
    expect(javaAnalysis.testing.coverageDetected).toBe(true);

    const rustRepo = await createRepo("rust-inline", {
      "Cargo.toml": '[package]\nname = "rust-inline"\n',
      "src/main.rs": "#[cfg(test)]\nmod tests {\n  #[test]\n  fn it_works() {}\n}\n"
    });
    const rustAnalysis = await analyzeRepository(rustRepo);
    expect(rustAnalysis.testing.detected).toBe(true);
    expect(rustAnalysis.testing.frameworks).toContain("cargo test");
    expect(rustAnalysis.testing.testFiles).toBe(1);

    const vbRepo = await createRepo("vb-app", {
      "app.vbproj": '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework></PropertyGroup></Project>',
      "Program.vb": "Module Program\nEnd Module\n"
    });
    const vbAnalysis = await analyzeRepository(vbRepo);
    expect(vbAnalysis.ecosystem).toBe("dotnet");
    expect(vbAnalysis.languages).toContain("vb");

    const kotlinRepo = await createRepo("kt-app", {
      "build.gradle.kts": 'dependencies { testImplementation("org.junit.jupiter:junit-jupiter:5.10.0") }',
      "src/main/kotlin/App.kt": "fun main() {}\n",
      "src/test/kotlin/AppTest.kt": "class AppTest {}\n"
    });
    const kotlinAnalysis = await analyzeRepository(kotlinRepo);
    expect(kotlinAnalysis.languages).toContain("kotlin");
    const kotlinScaffold = await handleScaffoldSkill(
      scaffoldSkillInputSchema.parse({ repoPath: kotlinRepo, dependency: "org.junit.jupiter:junit-jupiter" }),
      { cache: new RecipeCache(), source: failingSource }
    );
    expect(kotlinScaffold.skillMarkdown).toContain("- ./gradlew test");
  });

  it("detects deep Scala trees, build.sbt, project.clj, Django tests.py, and ignores .gradle.kts for Kotlin", async () => {
    const scalaRepo = await createRepo("scala-deep", {
      "build.sbt": 'scalaVersion := "2.13.12"\nlibraryDependencies += "org.scalatest" %% "scalatest" % "3.2.17" % Test\n',
      "src/main/scala/com/example/deep/App.scala": "object App\n"
    });
    const scalaAnalysis = await analyzeRepository(scalaRepo);
    expect(scalaAnalysis.ecosystem).toBe("java");
    expect(scalaAnalysis.packageManager).toBe("sbt");
    expect(scalaAnalysis.languages).toContain("scala");
    expect(scalaAnalysis.dependencies["org.scalatest:scalatest"]).toBe("3.2.17");

    const clojureRepo = await createRepo("clj-app", {
      "project.clj": '(defproject demo "0.1.0" :dependencies [[org.clojure/clojure "1.10.1"]])',
      "src/demo/core.clj": "(ns demo.core)\n"
    });
    const cljAnalysis = await analyzeRepository(clojureRepo);
    expect(cljAnalysis.packageManager).toBe("leiningen");
    expect(cljAnalysis.languages).toContain("clojure");
    expect(cljAnalysis.dependencies["org.clojure/clojure"]).toBe("1.10.1");

    const javaKtsRepo = await createRepo("java-kts", {
      "build.gradle.kts": 'plugins { java }',
      "settings.gradle.kts": 'rootProject.name = "demo"',
      "src/main/java/App.java": "class App {}\n"
    });
    const javaKtsAnalysis = await analyzeRepository(javaKtsRepo);
    expect(javaKtsAnalysis.languages).toEqual(["java"]);

    const djangoRepo = await createRepo("django-tests", {
      "requirements.txt": "django==4.2.0\n",
      "app/tests.py": "from django.test import TestCase\n"
    });
    const djangoAnalysis = await analyzeRepository(djangoRepo);
    expect(djangoAnalysis.testing.detected).toBe(true);
    expect(djangoAnalysis.testing.testFiles).toBe(1);
  });

  it("parses PEP 621 pyproject.toml, .NET central packages, Cargo workspace, and polyglot workspaces", async () => {
    const fullstack = await createRepo("pep621-polyglot", {
      "package.json": JSON.stringify({ name: "root", private: true, workspaces: ["frontend"] }),
      "frontend/package.json": JSON.stringify({
        name: "frontend",
        dependencies: { react: "^19.0.0" },
        devDependencies: { "@playwright/test": "^1.50.0", vite: "^6.0.0" }
      }),
      "backend/pyproject.toml": [
        "[project]",
        'name = "backend"',
        'requires-python = ">=3.13,<4.0"',
        "dependencies = [",
        '  "fastapi[standard]>=0.115.0,<1.0.0",',
        '  "sqlmodel>=0.0.22,<1.0.0",',
        "]",
        "[dependency-groups]",
        'dev = ["pytest>=8.0.0", "ruff>=0.8.0"]'
      ].join("\n"),
      "uv.lock": "",
      "compose.yml": "services:\n  api:\n    build: ./backend\n"
    });
    const fullAnalysis = await analyzeRepository(fullstack);
    expect(fullAnalysis.ecosystems).toEqual(["javascript", "python"]);
    expect(fullAnalysis.dependencies.fastapi).toBe(">=0.115.0,<1.0.0");
    expect(fullAnalysis.dependencies.react).toBe("^19.0.0");
    expect(fullAnalysis.devDependencies.pytest).toBe(">=8.0.0");
    expect(fullAnalysis.runtime.versions?.python).toBe(">=3.13,<4.0");
    expect(fullAnalysis.frameworks).toContain("fastapi");
    expect(fullAnalysis.frameworks).toContain("react");
    expect(fullAnalysis.testing.frameworks).toContain("playwright");
    expect(fullAnalysis.testing.frameworks).toContain("pytest");
    expect(fullAnalysis.docker.detected).toBe(true);

    const dotnetCpm = await createRepo("dotnet-cpm", {
      "Directory.Build.props": "<Project><PropertyGroup><TargetFramework>net9.0</TargetFramework></PropertyGroup></Project>",
      "Directory.Packages.props":
        '<Project><ItemGroup><PackageVersion Include="Serilog" Version="4.2.0" /><PackageVersion Include="xunit" Version="2.9.3" /></ItemGroup></Project>',
      "src/App/App.csproj": '<Project Sdk="Microsoft.NET.Sdk.Web"><ItemGroup><PackageReference Include="Serilog" /></ItemGroup></Project>',
      "tests/App.Tests/App.Tests.csproj": '<Project Sdk="Microsoft.NET.Sdk"><ItemGroup><PackageReference Include="xunit" /></ItemGroup></Project>'
    });
    const dotnetAnalysis = await analyzeRepository(dotnetCpm);
    expect(dotnetAnalysis.runtime.versions?.dotnet).toBe("9.0");
    expect(dotnetAnalysis.dependencies.Serilog).toBe("4.2.0");
    expect(dotnetAnalysis.dependencies.xunit).toBe("2.9.3");
    expect(dotnetAnalysis.testing.frameworks).toContain("xunit");

    const rustWs = await createRepo("rust-ws", {
      "Cargo.toml": '[workspace]\nmembers = ["crates/a"]\n[workspace.package]\nrust-version = "1.85"\n[workspace.dependencies]\ntokio = "1.40.0"\n'
    });
    const rustAnalysis = await analyzeRepository(rustWs);
    expect(rustAnalysis.runtime.versions?.rust).toBe("1.85");
    expect(rustAnalysis.dependencies.tokio).toBe("1.40.0");
  });

  it("prioritizes root PHP composer manifest over vendored libraries, ignores vendor_old, and recommends default PHP and general skills", async () => {
    const legacyPhp = await createRepo("legacy-php-vendored", {
      "composer.json": JSON.stringify({
        require: { php: ">=5.2", "ext-curl": "*", "stripe/stripe-php": "^15.7" }
      }),
      "index.php": "<?php echo 'legacy';\n",
      "PHPMailer/composer.json": JSON.stringify({
        name: "phpmailer/phpmailer",
        type: "library",
        require: { php: ">=5.5.0" },
        "require-dev": { "phpunit/phpunit": "4.8.*" }
      }),
      "PHPMailer/src/PHPMailer.php": "<?php class PHPMailer {}\n",
      "vendor_old/phpunit/tests/OldTest.php": "<?php class OldTest {}\n"
    });

    const analysis = await analyzeRepository(legacyPhp);
    expect(analysis.projectName).toBeUndefined();
    expect(analysis.runtime.versions?.php).toBe(">=5.2");
    expect(analysis.dependencies["stripe/stripe-php"]).toBe("^15.7");
    expect(analysis.devDependencies).toEqual({});
    expect(analysis.testing.detected).toBe(false);
    expect(analysis.testing.testFiles).toBe(0);

    const recommended = await handleRecommendRecipes(recommendRecipesInputSchema.parse({ repoPath: legacyPhp }));
    const ids = recommended.recommendations.map((item) => item.recipeId);
    expect(ids).toContain("php-legacy-to-8x-runtime");
    expect(ids).toContain("php-pdo-prepared-statements");
    expect(ids).toContain("security-hardening-baseline");
    expect(ids).toContain("senior-code-review");
    expect(recommended.recommendations[0]?.risk === "critical" || recommended.recommendations[0]?.risk === "high").toBe(
      true
    );

    const generalSearch = await handleSearchRecipes(searchRecipesInputSchema.parse({ ecosystem: "general", category: "security" }));
    expect(generalSearch.matches.map((entry) => entry.id)).toContain("security-hardening-baseline");
  });
});
