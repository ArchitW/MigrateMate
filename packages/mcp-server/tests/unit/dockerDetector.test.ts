import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { detectDocker } from "../../src/analyzers/javascript/dockerDetector.js";

const fixturesDir = fileURLToPath(new URL("../fixtures", import.meta.url));
let tempRoot: string;

beforeAll(async () => {
  tempRoot = await mkdtemp(path.join(os.tmpdir(), "migratemate-docker-"));
});

afterAll(async () => {
  await rm(tempRoot, { recursive: true, force: true });
});

describe("detectDocker", () => {
  it("detects the Node 12 fixture Dockerfile", async () => {
    await expect(detectDocker(path.join(fixturesDir, "node12-express-no-tests"))).resolves.toEqual({
      detected: true,
      nodeImages: ["node:12"]
    });
  });

  it("returns not detected when no Docker files exist", async () => {
    await expect(detectDocker(path.join(fixturesDir, "node14-react-jest"))).resolves.toEqual({
      detected: false,
      nodeImages: []
    });
  });

  it("extracts multiple Node images from a multi-stage Dockerfile", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "multi-stage-"));
    await writeFile(
      path.join(repo, "Dockerfile"),
      "FROM node:16-alpine AS build\nRUN npm ci\nFROM node:20 AS runtime\nCOPY --from=build /app /app\n"
    );
    await expect(detectDocker(repo)).resolves.toEqual({
      detected: true,
      nodeImages: ["node:16-alpine", "node:20"]
    });
  });

  it("detects docker-compose files without a Dockerfile", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "compose-"));
    await writeFile(path.join(repo, "docker-compose.yaml"), "services:\n  app:\n    image: node:18\n");
    await expect(detectDocker(repo)).resolves.toEqual({ detected: true, nodeImages: [] });
  });

  it("extracts registry-prefixed Node images from a Dockerfile", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "registry-"));
    await writeFile(path.join(repo, "Dockerfile"), "FROM docker.io/node:lts-alpine\n");
    await expect(detectDocker(repo)).resolves.toEqual({
      detected: true,
      nodeImages: ["node:lts-alpine"]
    });
  });

  it("detects compose.yml", async () => {
    const repo = await mkdtemp(path.join(tempRoot, "compose-v2-"));
    await writeFile(path.join(repo, "compose.yml"), "services:\n  api:\n    build: ./backend\n");
    await expect(detectDocker(repo)).resolves.toEqual({ detected: true, nodeImages: [] });
  });
});
