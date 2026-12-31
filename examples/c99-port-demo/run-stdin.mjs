#!/usr/bin/env node
/**
 * Small no-shell helper to pipe a sample file's bytes into a CLI binary on stdin.
 * Usage: node run-stdin.mjs <binary-path> <input-file-path>
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const [, , binPath, inputPath] = process.argv;
if (!binPath || !inputPath) {
  process.stderr.write("usage: run-stdin.mjs <binary-path> <input-file-path>\n");
  process.exit(2);
}

const input = fs.readFileSync(inputPath);
const result = spawnSync(binPath, ["-"], {
  input,
  stdio: ["pipe", "pipe", "pipe"]
});

if (result.error) {
  process.stderr.write(`error: ${result.error.message}\n`);
  process.exit(1);
}
if (result.stdout) {
  process.stdout.write(result.stdout);
}
if (result.stderr) {
  process.stderr.write(result.stderr);
}
process.exit(result.status ?? 1);
