import path from "node:path";
import { exists, glob } from "../../utils/fs.js";
import { searchInFiles } from "../../utils/textSearch.js";
import type { DockerAnalysis } from "./types.js";

const DOCKER_FILES = ["Dockerfile", "docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"];

/**
 * Detects Docker usage and Node base images from Dockerfile FROM lines.
 * Multi-stage Dockerfiles can produce more than one node image.
 */
export async function detectDocker(repoPath: string): Promise<DockerAnalysis> {
  let detected = false;
  for (const file of DOCKER_FILES) {
    if (await exists(path.join(repoPath, file))) {
      detected = true;
      break;
    }
  }

  if (!detected) {
    const nestedDockerfiles = await glob("**/Dockerfile", { cwd: repoPath, maxDepth: 2 });
    if (nestedDockerfiles.length > 0) {
      detected = true;
    }
  }

  if (!detected) {
    return { detected: false, nodeImages: [] };
  }

  const nodeImages: string[] = [];
  const dockerfilePath = path.join(repoPath, "Dockerfile");
  if (await exists(dockerfilePath)) {
    const matches = await searchInFiles([dockerfilePath], /^\s*FROM\s+(?:--\S+\s+)*(?:[^\s/]+\/)*node:/i);
    for (const match of matches) {
      const fromMatch = /^\s*FROM\s+(?:--\S+\s+)*(?:[^\s/]+\/)*node:([^\s]+)/i.exec(match.text);
      const tag = fromMatch?.[1];
      if (tag) {
        const image = `node:${tag}`;
        if (!nodeImages.includes(image)) {
          nodeImages.push(image);
        }
      }
    }
  }

  return { detected: true, nodeImages };
}
