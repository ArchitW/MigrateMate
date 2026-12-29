import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { exists, readFile } from "../utils/fs.js";
import { resolveRepoPath } from "../utils/paths.js";
import { isProductionSourceFile } from "./scanIgnore.js";

const execFileAsync = promisify(execFile);

export type GitRunner = (args: string[], options: { cwd: string }) => Promise<{ stdout: string; stderr: string }>;

export interface FileHotspot {
  file: string;
  commits: number;
  linesAdded: number;
  linesDeleted: number;
  churn: number;
  complexity: number;
  hotspotScore: number;
  authors: number;
  primaryAuthorShare: number;
}

export interface CoupledFilePair {
  fileA: string;
  fileB: string;
  sharedCommits: number;
  couplingRatio: number;
  crossDirectory: boolean;
}

export interface OwnershipRisk {
  file: string;
  kind: "single-owner-silo" | "ownership-diffusion";
  commits: number;
  authors: number;
  primaryAuthorShare: number;
}

export interface BehavioralAnalysis {
  repoPath: string;
  available: boolean;
  commitsAnalyzed: number;
  hotspots: FileHotspot[];
  coupledPairs: CoupledFilePair[];
  ownershipRisks: OwnershipRisk[];
  warning?: string;
}

export interface BehavioralOptions {
  maxCommits?: number;
  maxResults?: number;
  git?: GitRunner;
}

const DEFAULT_GIT_RUNNER: GitRunner = async (args, options) => {
  const { stdout, stderr } = await execFileAsync("git", args, {
    cwd: options.cwd,
    maxBuffer: 8 * 1024 * 1024
  });
  return { stdout: String(stdout), stderr: String(stderr) };
};

interface CommitRecord {
  author: string;
  files: Array<{ file: string; added: number; deleted: number }>;
}

function estimateComplexity(content: string): number {
  const lines = content.split(/\r?\n/).length;
  const branchTokens = (content.match(/\b(?:if|else|elseif|for|foreach|while|switch|case|catch)\b|&&|\|\|/g) ?? [])
    .length;
  return Math.round(lines / 20 + branchTokens * 1.5);
}

function parseGitNumstatLog(stdout: string): CommitRecord[] {
  const commits: CommitRecord[] = [];
  let current: CommitRecord | null = null;

  for (const rawLine of stdout.split(/\r?\n/)) {
    if (rawLine.startsWith("@@@")) {
      const parts = rawLine.slice(3).split("|");
      const author = (parts[1] ?? "unknown").trim() || "unknown";
      current = { author, files: [] };
      commits.push(current);
      continue;
    }
    if (!current || rawLine.trim().length === 0) {
      continue;
    }
    const match = /^(\d+|-)\t(\d+|-)\t(.+)$/.exec(rawLine);
    if (!match?.[3]) {
      continue;
    }
    const file = match[3].trim();
    if (!isProductionSourceFile(file)) {
      continue;
    }
    const added = match[1] === "-" ? 0 : Number.parseInt(match[1] ?? "0", 10);
    const deleted = match[2] === "-" ? 0 : Number.parseInt(match[2] ?? "0", 10);
    current.files.push({ file, added, deleted });
  }
  return commits;
}

/**
 * Mines Git history for churn, complexity-weighted hotspots, temporal change
 * coupling, and author ownership risks. Gracefully degrades outside git repos.
 */
export async function analyzeBehavioralHistory(
  repoPathInput: string,
  options: BehavioralOptions = {}
): Promise<BehavioralAnalysis> {
  const repoPath = await resolveRepoPath(repoPathInput);
  const git = options.git ?? DEFAULT_GIT_RUNNER;
  const maxCommits = options.maxCommits ?? 200;
  const maxResults = options.maxResults ?? 15;

  if (!options.git && !(await exists(path.join(repoPath, ".git")))) {
    return {
      repoPath,
      available: false,
      commitsAnalyzed: 0,
      hotspots: [],
      coupledPairs: [],
      ownershipRisks: [],
      warning: "No .git repository found; behavioral VCS hotspot analysis was skipped."
    };
  }

  let stdout = "";
  try {
    const result = await git(
      ["log", "-n", String(maxCommits), "--numstat", "--format=@@@%H|%an|%ae|%aI", "--no-renames"],
      { cwd: repoPath }
    );
    stdout = result.stdout;
  } catch (error) {
    return {
      repoPath,
      available: false,
      commitsAnalyzed: 0,
      hotspots: [],
      coupledPairs: [],
      ownershipRisks: [],
      warning: `Could not read git history: ${error instanceof Error ? error.message : String(error)}`
    };
  }

  const commits = parseGitNumstatLog(stdout);
  const stats = new Map<
    string,
    { commits: number; added: number; deleted: number; authorCounts: Map<string, number> }
  >();
  const coChanges = new Map<string, number>();

  for (const commit of commits) {
    const touchedFiles = [...new Set(commit.files.map((item) => item.file))].sort();
    for (const item of commit.files) {
      let entry = stats.get(item.file);
      if (!entry) {
        entry = { commits: 0, added: 0, deleted: 0, authorCounts: new Map() };
        stats.set(item.file, entry);
      }
      entry.added += item.added;
      entry.deleted += item.deleted;
    }
    for (const file of touchedFiles) {
      const entry = stats.get(file)!;
      entry.commits += 1;
      entry.authorCounts.set(commit.author, (entry.authorCounts.get(commit.author) ?? 0) + 1);
    }

    // Skip huge bulk commits (>20 files) so formatting/renaming sweeps do not distort change coupling.
    if (touchedFiles.length >= 2 && touchedFiles.length <= 20) {
      for (let i = 0; i < touchedFiles.length; i += 1) {
        for (let j = i + 1; j < touchedFiles.length; j += 1) {
          const key = `${touchedFiles[i]}::${touchedFiles[j]}`;
          coChanges.set(key, (coChanges.get(key) ?? 0) + 1);
        }
      }
    }
  }

  const hotspots: FileHotspot[] = [];
  const ownershipRisks: OwnershipRisk[] = [];

  for (const [file, entry] of stats.entries()) {
    const fullPath = path.join(repoPath, file);
    if (!(await exists(fullPath))) {
      continue;
    }
    let complexity = 1;
    try {
      complexity = estimateComplexity(await readFile(fullPath));
    } catch {
      continue;
    }
    const maxAuthorCommits = Math.max(...entry.authorCounts.values(), 0);
    const primaryAuthorShare = entry.commits > 0 ? Number((maxAuthorCommits / entry.commits).toFixed(2)) : 1;
    const authors = entry.authorCounts.size;
    const churn = entry.added + entry.deleted;
    const hotspotScore = Math.round(entry.commits * (1 + complexity / 10));

    hotspots.push({
      file,
      commits: entry.commits,
      linesAdded: entry.added,
      linesDeleted: entry.deleted,
      churn,
      complexity,
      hotspotScore,
      authors,
      primaryAuthorShare
    });

    if (entry.commits >= 5 && authors === 1) {
      ownershipRisks.push({
        file,
        kind: "single-owner-silo",
        commits: entry.commits,
        authors,
        primaryAuthorShare
      });
    } else if (entry.commits >= 5 && authors >= 4) {
      ownershipRisks.push({
        file,
        kind: "ownership-diffusion",
        commits: entry.commits,
        authors,
        primaryAuthorShare
      });
    }
  }

  hotspots.sort((a, b) => b.hotspotScore - a.hotspotScore || b.churn - a.churn || a.file.localeCompare(b.file));
  ownershipRisks.sort((a, b) => b.commits - a.commits || a.file.localeCompare(b.file));

  const coupledPairs: CoupledFilePair[] = [];
  for (const [key, sharedCommits] of coChanges.entries()) {
    if (sharedCommits < 3) {
      continue;
    }
    const [fileA, fileB] = key.split("::") as [string, string];
    const commitsA = stats.get(fileA)?.commits ?? 0;
    const commitsB = stats.get(fileB)?.commits ?? 0;
    const denom = Math.min(commitsA, commitsB);
    if (denom === 0) {
      continue;
    }
    const couplingRatio = Number((sharedCommits / denom).toFixed(2));
    if (couplingRatio >= 0.5) {
      coupledPairs.push({
        fileA,
        fileB,
        sharedCommits,
        couplingRatio,
        crossDirectory: path.dirname(fileA) !== path.dirname(fileB)
      });
    }
  }

  coupledPairs.sort(
    (a, b) =>
      Number(b.crossDirectory) - Number(a.crossDirectory) ||
      b.sharedCommits - a.sharedCommits ||
      b.couplingRatio - a.couplingRatio
  );

  return {
    repoPath,
    available: true,
    commitsAnalyzed: commits.length,
    hotspots: hotspots.slice(0, maxResults),
    coupledPairs: coupledPairs.slice(0, maxResults),
    ownershipRisks: ownershipRisks.slice(0, maxResults)
  };
}
