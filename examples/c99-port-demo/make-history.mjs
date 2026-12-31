#!/usr/bin/env node
/**
 * Initializes a deterministic local Git history in a target directory (defaults
 * to a scratch copy passed as argv[2]) so analyze_hotspots sees realistic churn
 * with src/counter.c as the highest-churn module and identical commit SHAs
 * across repeated runs.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const targetDir = path.resolve(process.argv[2] ?? process.cwd());

const BASE_ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "MigrateMate Demo",
  GIT_AUTHOR_EMAIL: "demo@migratemate.local",
  GIT_COMMITTER_NAME: "MigrateMate Demo",
  GIT_COMMITTER_EMAIL: "demo@migratemate.local",
  GIT_CONFIG_NOSYSTEM: "1"
};

function git(args, isoDate) {
  const env = isoDate
    ? { ...BASE_ENV, GIT_AUTHOR_DATE: isoDate, GIT_COMMITTER_DATE: isoDate }
    : BASE_ENV;
  return execFileSync("git", args, { cwd: targetDir, env, encoding: "utf8" }).trim();
}

function writeAndCommit(relPath, content, message, isoDate) {
  const full = path.join(targetDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
  git(["add", relPath]);
  git(["commit", "-m", message], isoDate);
}

const existingGit = path.join(targetDir, ".git");
if (fs.existsSync(existingGit)) {
  fs.rmSync(existingGit, { recursive: true, force: true });
}

git(["init", "-b", "main"]);
git(["config", "core.autocrlf", "false"]);

// Capture final committed contents before staging intermediate history.
const finalCounter = fs.readFileSync(path.join(targetDir, "src/counter.c"), "utf8");
const finalMain = fs.readFileSync(path.join(targetDir, "src/main.c"), "utf8");

// Commit 1: baseline snapshot of all fixture files (excluding .migratemate/build/target).
git(["add", "Makefile", ".gitignore", "README.md", "make-history.mjs", "run-stdin.mjs", "src/stats.h", "src/checksum.c", "samples", "rust"]);
writeAndCommit(
  "src/counter.c",
  `#include "stats.h"\n\nvoid stats_init(TextStats *stats) {\n    stats->lines = 0;\n    stats->words = 0;\n    stats->bytes = 0;\n    stats->checksum = fnv1a_init();\n}\n\nvoid stats_feed(TextStats *stats, const unsigned char *data, size_t len, int *in_word) {\n    (void)in_word;\n    stats->bytes += (unsigned long)len;\n    stats->checksum = fnv1a_update(stats->checksum, data, len);\n}\n`,
  "feat: initial textstats skeleton",
  "2026-01-10T10:00:00Z"
);

// Commit 2: add line counting in counter.c.
writeAndCommit(
  "src/counter.c",
  `#include "stats.h"\n\nvoid stats_init(TextStats *stats) {\n    stats->lines = 0;\n    stats->words = 0;\n    stats->bytes = 0;\n    stats->checksum = fnv1a_init();\n}\n\nvoid stats_feed(TextStats *stats, const unsigned char *data, size_t len, int *in_word) {\n    size_t i;\n    (void)in_word;\n    stats->bytes += (unsigned long)len;\n    stats->checksum = fnv1a_update(stats->checksum, data, len);\n    for (i = 0; i < len; i++) {\n        if (data[i] == '\\n') {\n            stats->lines += 1;\n        }\n    }\n}\n`,
  "feat: count newline characters in counter",
  "2026-01-15T10:00:00Z"
);

// Commit 3: add space-only word counting in counter.c.
writeAndCommit(
  "src/counter.c",
  `#include "stats.h"\n\nvoid stats_init(TextStats *stats) {\n    stats->lines = 0;\n    stats->words = 0;\n    stats->bytes = 0;\n    stats->checksum = fnv1a_init();\n}\n\nvoid stats_feed(TextStats *stats, const unsigned char *data, size_t len, int *in_word) {\n    size_t i;\n    stats->bytes += (unsigned long)len;\n    stats->checksum = fnv1a_update(stats->checksum, data, len);\n    for (i = 0; i < len; i++) {\n        unsigned char ch = data[i];\n        if (ch == '\\n') {\n            stats->lines += 1;\n        }\n        if (ch == ' ' || ch == '\\n') {\n            *in_word = 0;\n        } else if (!*in_word) {\n            *in_word = 1;\n            stats->words += 1;\n        }\n    }\n}\n`,
  "feat: add word counting in counter",
  "2026-01-20T10:00:00Z"
);

// Commit 4: touch main.c CLI entrypoint.
writeAndCommit("src/main.c", finalMain, "feat: add CLI stdin/file handling", "2026-01-22T10:00:00Z");

// Commit 5: finalize ASCII whitespace helper in counter.c (highest-churn module).
writeAndCommit("src/counter.c", finalCounter, "fix: handle full ASCII whitespace in counter", "2026-01-25T10:00:00Z");

const sha = git(["rev-parse", "HEAD"]);
console.log(JSON.stringify({ targetDir, head: sha }));
