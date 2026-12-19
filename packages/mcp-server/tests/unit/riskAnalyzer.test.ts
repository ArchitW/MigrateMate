import { describe, expect, it } from "vitest";
import { analyzeRisks, summarizeRisks } from "../../src/analyzers/javascript/riskAnalyzer.js";
import type { CiAnalysis, DockerAnalysis, TestAnalysis } from "../../src/analyzers/javascript/types.js";

const noTests: TestAnalysis = {
  detected: false,
  frameworks: [],
  testScripts: [],
  testFiles: 0,
  coverageDetected: false,
  confidence: "none"
};

const goodTests: TestAnalysis = {
  detected: true,
  frameworks: ["vitest"],
  testScripts: ["test"],
  testFiles: 10,
  coverageDetected: true,
  confidence: "high"
};

const noCi: CiAnalysis = { detected: false, providers: [], nodeVersions: [] };
const withCi: CiAnalysis = { detected: true, providers: ["github-actions"], nodeVersions: ["20"] };
const noDocker: DockerAnalysis = { detected: false, nodeImages: [] };
const withDocker: DockerAnalysis = { detected: true, nodeImages: ["node:20"] };

describe("analyzeRisks", () => {
  it("reports risks for an old Node 12 Express repository", () => {
    const risks = analyzeRisks({
      runtime: { node: "12.x", sources: ["package.json engines.node", "Dockerfile"] },
      testing: noTests,
      ci: noCi,
      docker: withDocker,
      dependencies: { express: "4.16.0", request: "2.88.2" },
      devDependencies: {},
      lockfiles: ["yarn.lock", "package-lock.json"],
      buildTools: ["webpack", "babel", "typescript", "esbuild"],
      tsconfig: { strict: false }
    });
    const ids = risks.map((risk) => risk.id);
    expect(ids).toContain("runtime-node-12");
    expect(ids).toContain("deprecated-request");
    expect(ids).toContain("test-confidence-none");
    expect(ids).toContain("multiple-lockfiles-detected");
    expect(ids).toContain("high-build-complexity");
    expect(ids).toContain("typescript-loose-config");
    expect(ids).toContain("ci-not-detected");
    expect(risks.find((risk) => risk.id === "runtime-node-12")).toMatchObject({
      severity: "high",
      title: "Node.js 12 detected"
    });
    expect(risks.find((risk) => risk.id === "deprecated-request")?.evidence).toEqual([
      "dependencies.request: 2.88.2"
    ]);
    expect(risks.find((risk) => risk.id === "multiple-lockfiles-detected")?.severity).toBe("medium");
  });

  it("reports no risks for a modern, tested repository", () => {
    const risks = analyzeRisks({
      runtime: { node: "20.x", sources: ["package.json engines.node"] },
      testing: goodTests,
      ci: withCi,
      docker: withDocker,
      dependencies: { express: "4.18.0", react: "18.2.0", lodash: "4.17.21" },
      devDependencies: { typescript: "5.2.0" },
      lockfiles: ["package-lock.json"],
      buildTools: ["typescript"],
      tsconfig: { strict: true }
    });
    expect(risks).toEqual([]);
  });

  it("detects deprecated devDependencies, pre-1.0 dependencies, and old frameworks", () => {
    const risks = analyzeRisks({
      runtime: { node: "16.x", sources: ["Dockerfile"] },
      testing: { ...goodTests, confidence: "low" },
      ci: withCi,
      docker: noDocker,
      dependencies: { "left-pad": "0.1.0", next: "11.0.0" },
      devDependencies: { "node-sass": "4.14.0" }
    });
    const ids = risks.map((risk) => risk.id);
    expect(ids).toContain("outdated-dependencies");
    expect(ids).toContain("outdated-nextjs");
    expect(ids).toContain("deprecated-node-sass");
    expect(ids).toContain("docker-not-detected");
    expect(ids).toContain("runtime-node-16");
    expect(risks.find((risk) => risk.id === "runtime-node-16")?.severity).toBe("medium");
  });
});

describe("summarizeRisks", () => {
  it("computes overall risk and readiness", () => {
    expect(summarizeRisks([], goodTests)).toEqual({
      overallRisk: "low",
      testConfidence: "high",
      migrationReadiness: "high"
    });
    expect(
      summarizeRisks(
        [{ id: "runtime-node-12", title: "Node.js 12 detected", severity: "high", evidence: [] }],
        goodTests
      )
    ).toEqual({ overallRisk: "high", testConfidence: "high", migrationReadiness: "medium" });
    expect(summarizeRisks([], noTests)).toEqual({
      overallRisk: "low",
      testConfidence: "none",
      migrationReadiness: "low"
    });
  });
});
