import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { createEmptyIndex, validateRecipeIndex } from "../recipes/recipeIndex.js";
import type { RecipeIndex, RecipeIndexEntry } from "../recipes/recipeTypes.js";
import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";
import { ensureDir } from "../utils/fs.js";
import type { Ecosystem } from "./skillTypes.js";

const execFileAsync = promisify(execFile);

export type GitRunner = (
  args: string[],
  options?: { cwd?: string }
) => Promise<{ stdout: string; stderr: string }>;

/**
 * Runs git with argument arrays only (no shell). GIT_TERMINAL_PROMPT=0 makes
 * an auth failure return an error instead of a prompt.
 */
export async function defaultGitRunner(
  args: string[],
  options: { cwd?: string } = {}
): Promise<{ stdout: string; stderr: string }> {
  try {
    const result = await execFileAsync("git", args, {
      ...(options.cwd ? { cwd: options.cwd } : {}),
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      maxBuffer: 16 * 1024 * 1024
    });
    return { stdout: result.stdout, stderr: result.stderr };
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message?: string; code?: number | string };
    throw new MigrateMateError(
      ERROR_CODES.GIT_COMMAND_FAILED,
      `Git command failed: git ${args[0] ?? ""}`,
      {
        step: args[0],
        exitCode: failure.code,
        stderr: (failure.stderr ?? "").trim().slice(0, 1000) || failure.message
      }
    );
  }
}

async function resolveAuthor(git: GitRunner, cwd: string): Promise<{ name: string; email: string }> {
  let name = "MigrateMate contributor";
  let email = "contributor@users.noreply.github.com";
  try {
    const configuredName = (await git(["config", "user.name"], { cwd })).stdout.trim();
    if (configuredName) {
      name = configuredName;
    }
  } catch {
    // Fall back to a neutral author when git has no user.name.
  }
  try {
    const configuredEmail = (await git(["config", "user.email"], { cwd })).stdout.trim();
    if (configuredEmail) {
      email = configuredEmail;
    }
  } catch {
    // Fall back to a neutral author when git has no user.email.
  }
  return { name, email };
}

export interface CreateSkillPullRequestOptions {
  repo: string;
  baseBranch: string;
  branchName: string;
  ecosystem: Ecosystem;
  recipePath: string;
  indexPath: string;
  skillMarkdown: string;
  indexEntry: RecipeIndexEntry;
  title: string;
  body: string;
  /** Explicit token. When undefined, GITHUB_TOKEN and GH_TOKEN are checked. */
  token?: string;
  git?: GitRunner;
  fetch?: typeof fetch;
}

export interface CreateSkillPullRequestResult {
  repo: string;
  branch: string;
  baseBranch: string;
  commitSha: string;
  files: string[];
  pullRequest: { url: string; number: number } | null;
  compareUrl: string;
  warning?: string;
}

/**
 * Clones the skill repository, adds the skill file, updates the recipe index,
 * commits on a new branch, pushes the branch, and creates a pull request with
 * the GitHub REST API when a token exists. The temporary clone is always
 * removed.
 */
export async function createSkillPullRequest(
  options: CreateSkillPullRequestOptions
): Promise<CreateSkillPullRequestResult> {
  const git = options.git ?? defaultGitRunner;
  const fetchImpl = options.fetch ?? fetch;
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "migratemate-skill-pr-"));
  const files = [options.recipePath, options.indexPath];
  const compareUrl = `https://github.com/${options.repo}/compare/${options.baseBranch}...${options.branchName}?expand=1`;

  try {
    await git([
      "clone",
      "--depth",
      "1",
      "--branch",
      options.baseBranch,
      `git@github.com:${options.repo}.git`,
      tempDir
    ]);
    await git(["checkout", "-b", options.branchName], { cwd: tempDir });

    const indexFile = path.join(tempDir, ...options.indexPath.split("/"));
    let index: RecipeIndex;
    try {
      index = JSON.parse(await readFile(indexFile, "utf8")) as RecipeIndex;
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") {
        index = createEmptyIndex(options.ecosystem, { repo: options.repo, branch: options.baseBranch });
      } else {
        throw new MigrateMateError(
          ERROR_CODES.SKILL_INVALID,
          `Could not read the recipe index at ${options.indexPath} in ${options.repo}.`,
          {
            repo: options.repo,
            indexPath: options.indexPath,
            reason: error instanceof Error ? error.message : String(error)
          }
        );
      }
    }
    if (index.recipes.some((entry) => entry.id === options.indexEntry.id)) {
      throw new MigrateMateError(
        ERROR_CODES.SKILL_EXISTS,
        `Skill "${options.indexEntry.id}" already exists in the ${options.ecosystem} index on ${options.repo}:${options.baseBranch}.`,
        { skillId: options.indexEntry.id, repo: options.repo, baseBranch: options.baseBranch }
      );
    }

    const recipeFile = path.join(tempDir, ...options.recipePath.split("/"));
    await ensureDir(path.dirname(recipeFile));
    const markdown = options.skillMarkdown.endsWith("\n") ? options.skillMarkdown : `${options.skillMarkdown}\n`;
    await writeFile(recipeFile, markdown, "utf8");
    index.recipes.push(options.indexEntry);
    validateRecipeIndex(index);
    await ensureDir(path.dirname(indexFile));
    await writeFile(indexFile, `${JSON.stringify(index, null, 2)}\n`, "utf8");

    await git(["add", "--", ...files], { cwd: tempDir });
    const author = await resolveAuthor(git, tempDir);
    await git(
      [
        "-c",
        `user.name=${author.name}`,
        "-c",
        `user.email=${author.email}`,
        "commit",
        "-m",
        `add skill: ${options.indexEntry.id}`
      ],
      { cwd: tempDir }
    );
    const commitSha = (await git(["rev-parse", "HEAD"], { cwd: tempDir })).stdout.trim();

    try {
      await git(["push", "-u", "origin", options.branchName], { cwd: tempDir });
    } catch (error) {
      throw new MigrateMateError(
        ERROR_CODES.SKILL_PUSH_FAILED,
        `Could not push branch "${options.branchName}" to ${options.repo}.`,
        {
          repo: options.repo,
          branch: options.branchName,
          reason: error instanceof Error ? error.message : String(error)
        }
      );
    }

    const token = options.token !== undefined ? options.token : (process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN ?? "");
    if (!token) {
      return {
        repo: options.repo,
        branch: options.branchName,
        baseBranch: options.baseBranch,
        commitSha,
        files,
        pullRequest: null,
        compareUrl,
        warning:
          "Branch pushed. Set GITHUB_TOKEN to create the pull request automatically, or open compareUrl to create it manually."
      };
    }

    let response: Response;
    try {
      response = await fetchImpl(`https://api.github.com/repos/${options.repo}/pulls`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "X-GitHub-Api-Version": "2022-11-28"
        },
        body: JSON.stringify({
          title: options.title,
          head: options.branchName,
          base: options.baseBranch,
          body: options.body
        })
      });
    } catch (error) {
      throw new MigrateMateError(
        ERROR_CODES.GITHUB_PR_FAILED,
        `Network request to create the pull request failed. Branch "${options.branchName}" was pushed. Open ${compareUrl} to create the pull request manually.`,
        {
          repo: options.repo,
          branch: options.branchName,
          compareUrl,
          reason: error instanceof Error ? error.message : String(error)
        }
      );
    }

    const text = await response.text();
    if (!response.ok) {
      throw new MigrateMateError(
        ERROR_CODES.GITHUB_PR_FAILED,
        `GitHub rejected the pull request with HTTP ${response.status}. Branch "${options.branchName}" was pushed. Open ${compareUrl} to create the pull request manually.`,
        {
          repo: options.repo,
          branch: options.branchName,
          status: response.status,
          compareUrl,
          response: text.slice(0, 500)
        }
      );
    }
    let data: { html_url?: string; number?: number };
    try {
      data = JSON.parse(text) as { html_url?: string; number?: number };
    } catch {
      throw new MigrateMateError(
        ERROR_CODES.GITHUB_PR_FAILED,
        `GitHub returned an unreadable pull request response. Branch "${options.branchName}" was pushed. Open ${compareUrl} to create the pull request manually.`,
        { repo: options.repo, branch: options.branchName, compareUrl }
      );
    }
    if (!data.html_url || typeof data.number !== "number") {
      throw new MigrateMateError(
        ERROR_CODES.GITHUB_PR_FAILED,
        `GitHub returned a pull request response without a URL or number. Branch "${options.branchName}" was pushed. Open ${compareUrl} to create the pull request manually.`,
        { repo: options.repo, branch: options.branchName, compareUrl }
      );
    }
    return {
      repo: options.repo,
      branch: options.branchName,
      baseBranch: options.baseBranch,
      commitSha,
      files,
      pullRequest: { url: data.html_url, number: data.number },
      compareUrl
    };
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}
