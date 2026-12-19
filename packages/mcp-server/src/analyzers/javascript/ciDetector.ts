import path from "node:path";
import { exists, glob, readFile } from "../../utils/fs.js";
import { extractWorkflowNodeVersions } from "./runtimeDetector.js";
import type { CiAnalysis } from "./types.js";

/**
 * Detects GitHub Actions workflows and extracts Node versions from
 * .github/workflows/*.yml and *.yaml.
 */
export async function detectCi(repoPath: string): Promise<CiAnalysis> {
  const workflowsDir = path.join(repoPath, ".github", "workflows");
  if (!(await exists(workflowsDir))) {
    return { detected: false, providers: [], nodeVersions: [] };
  }

  const workflowFiles = await glob("*.{yml,yaml}", { cwd: workflowsDir, maxDepth: 1 });
  if (workflowFiles.length === 0) {
    return { detected: false, providers: [], nodeVersions: [] };
  }

  const nodeVersions: string[] = [];
  for (const workflowFile of workflowFiles) {
    const content = await readFile(workflowFile);
    for (const version of extractWorkflowNodeVersions(content)) {
      if (!nodeVersions.includes(version)) {
        nodeVersions.push(version);
      }
    }
  }

  return {
    detected: true,
    providers: ["github-actions"],
    nodeVersions
  };
}
