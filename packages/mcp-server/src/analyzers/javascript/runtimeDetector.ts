import path from "node:path";
import { exists, readFile } from "../../utils/fs.js";
import { findFilesWithPattern, searchInFiles } from "../../utils/textSearch.js";
import type { PackageJsonData } from "./packageJsonAnalyzer.js";
import type { RuntimeAnalysis } from "../types.js";

export type { RuntimeAnalysis };

const VERSION_PATTERN = /^(?:lts(?:[-/].*)?|v?\d+(?:\.(?:\d+|x|\*))*(?:[-+][\w.-]+)?|[<>=~^]+\s*v?\d+(?:\.(?:\d+|x|\*))*)$/i;

function normalizeVersion(raw: string): string | undefined {
  const value = raw.trim().replace(/^['"]|['"]$/g, "");
  if (value.length === 0 || !VERSION_PATTERN.test(value)) {
    return undefined;
  }
  return value.replace(/^v(?=\d)/i, "");
}

function extractDockerNodeTags(lines: string[]): string[] {
  const tags: string[] = [];
  for (const line of lines) {
    const match = /^\s*FROM\s+(?:--platform=\S+\s+)?node:([^\s]+)/i.exec(line);
    if (match?.[1]) {
      const version = normalizeVersion(match[1]);
      if (version) {
        tags.push(version);
      }
    }
  }
  return tags;
}

export function extractWorkflowNodeVersions(content: string): string[] {
  const versions: string[] = [];

  for (const match of content.matchAll(/node-version\s*:\s*\[([^\]]*)\]/g)) {
    const items = (match[1] ?? "").split(",");
    for (const item of items) {
      const version = normalizeVersion(item);
      if (version) {
        versions.push(version);
      }
    }
  }

  for (const match of content.matchAll(/node-version\s*:\s*\n((?:[ \t]*-[ \t]*[^\n]+(?:\n|$))+)/g)) {
    const block = match[1] ?? "";
    for (const line of block.split("\n")) {
      const item = /^[ \t]*-[ \t]*(.+?)\s*$/.exec(line);
      const version = item?.[1] ? normalizeVersion(item[1]) : undefined;
      if (version) {
        versions.push(version);
      }
    }
  }

  for (const match of content.matchAll(/node-version\s*:\s*([^\s#[\],]+)/g)) {
    const value = match[1];
    if (!value) {
      continue;
    }
    const version = normalizeVersion(value);
    if (version && !versions.includes(version)) {
      versions.push(version);
    }
  }

  return versions;
}

/**
 * Detects Node.js versions from package.json engines, .nvmrc, .node-version,
 * Dockerfile base images, and GitHub Actions workflows. The primary version
 * is the first one found in that order.
 */
export async function detectRuntime(repoPath: string, packageJson: PackageJsonData): Promise<RuntimeAnalysis> {
  const discovered: Array<{ label: string; version: string }> = [];

  const engineNode = packageJson.engines.node ? normalizeVersion(packageJson.engines.node) : undefined;
  if (engineNode) {
    discovered.push({ label: "package.json engines.node", version: engineNode });
  }

  for (const fileName of [".nvmrc", ".node-version"]) {
    const filePath = path.join(repoPath, fileName);
    if (await exists(filePath)) {
      const content = await readFile(filePath);
      const firstLine = content.split(/\r?\n/).find((line) => line.trim().length > 0) ?? "";
      const version = normalizeVersion(firstLine);
      if (version) {
        discovered.push({ label: fileName, version });
      }
    }
  }

  const dockerfilePath = path.join(repoPath, "Dockerfile");
  if (await exists(dockerfilePath)) {
    const matches = await searchInFiles([dockerfilePath], /^\s*FROM\s+.*node:/i);
    for (const tag of extractDockerNodeTags(matches.map((match) => match.text))) {
      discovered.push({ label: "Dockerfile", version: tag });
    }
  }

  const workflowsDir = path.join(repoPath, ".github", "workflows");
  if (await exists(workflowsDir)) {
    const workflowFiles = await findFilesWithPattern(workflowsDir, "node-version", {
      glob: "*.{yml,yaml}"
    });
    for (const workflowFile of workflowFiles) {
      const content = await readFile(workflowFile);
      for (const version of extractWorkflowNodeVersions(content)) {
        discovered.push({ label: "GitHub Actions workflows", version });
      }
    }
  }

  const sources = [...new Set(discovered.map((item) => item.label))];
  return {
    ...(discovered.length > 0 && discovered[0] ? { node: discovered[0].version } : {}),
    sources
  };
}
