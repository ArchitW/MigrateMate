import path from "node:path";
import { exists, glob, readFile } from "../../utils/fs.js";
import { extractWorkflowNodeVersions } from "./runtimeDetector.js";
import type { CiAnalysis } from "./types.js";

/**
 * Detects GitHub Actions workflows and extracts Node versions from
 * .github/workflows/*.yml and *.yaml.
 */
export async function detectCi(repoPath: string): Promise<CiAnalysis> {
  const providers: string[] = [];
  const nodeVersions: string[] = [];

  const workflowsDir = path.join(repoPath, ".github", "workflows");
  if (await exists(workflowsDir)) {
    const workflowFiles = await glob("*.{yml,yaml}", { cwd: workflowsDir, maxDepth: 1 });
    if (workflowFiles.length > 0) {
      providers.push("github-actions");
      for (const workflowFile of workflowFiles) {
        const content = await readFile(workflowFile);
        for (const version of extractWorkflowNodeVersions(content)) {
          if (!nodeVersions.includes(version)) {
            nodeVersions.push(version);
          }
        }
      }
    }
  }

  const otherProviders: Array<{ provider: string; files: string[] }> = [
    { provider: "gitlab-ci", files: [".gitlab-ci.yml", ".gitlab-ci.yaml"] },
    { provider: "circleci", files: [".circleci/config.yml", ".circleci/config.yaml"] },
    { provider: "jenkins", files: ["Jenkinsfile"] },
    { provider: "bitbucket-pipelines", files: ["bitbucket-pipelines.yml"] },
    { provider: "azure-pipelines", files: ["azure-pipelines.yml", "azure-pipelines.yaml"] }
  ];
  for (const candidate of otherProviders) {
    for (const file of candidate.files) {
      if (await exists(path.join(repoPath, file))) {
        providers.push(candidate.provider);
        break;
      }
    }
  }

  return {
    detected: providers.length > 0,
    providers,
    nodeVersions
  };
}
