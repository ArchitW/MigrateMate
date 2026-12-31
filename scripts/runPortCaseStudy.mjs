#!/usr/bin/env node
/**
 * End-to-end C99 -> Rust port case study driver (repo tooling, not shipped).
 *
 * Requires explicit --confirmed flag before executing any repo commands or
 * invoking consent-gated oracle tools. Without --confirmed, prints the exact
 * argv lists that would be executed and exits 0.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const fixtureSrc = path.join(repoRoot, "examples", "c99-port-demo");
const serverEntry = path.join(repoRoot, "packages", "mcp-server", "dist", "index.js");
const committedWorkspace = path.join(fixtureSrc, ".migratemate");
const confirmed = process.argv.includes("--confirmed");

const PLANNED_COMMANDS = [
  { step: "history", argv: ["node", "make-history.mjs", "<scratchDir>"] },
  { step: "build-c", argv: ["make", "-C", "<scratchDir>", "all", "sanitize"] },
  { step: "sanitize-hello", argv: ["<scratchDir>/build/textstats-san", "samples/hello.txt"] },
  { step: "sanitize-punctuation", argv: ["<scratchDir>/build/textstats-san", "samples/punctuation.txt"] },
  { step: "sanitize-empty", argv: ["<scratchDir>/build/textstats-san", "samples/empty.txt"] },
  { step: "sanitize-stdin", argv: ["node", "run-stdin.mjs", "build/textstats-san", "samples/hello.txt"] },
  { step: "test-rust", argv: ["cargo", "test", "--manifest-path", "<scratchDir>/rust/Cargo.toml", "--offline"] },
  { step: "build-rust", argv: ["cargo", "build", "--manifest-path", "<scratchDir>/rust/Cargo.toml", "--release", "--offline"] },
  { step: "oracle-capture:demo-cli-file", argv: ["build/textstats", "samples/hello.txt"] },
  { step: "oracle-capture:demo-cli-punctuation", argv: ["build/textstats", "samples/punctuation.txt"] },
  { step: "oracle-capture:demo-cli-empty", argv: ["build/textstats", "samples/empty.txt"] },
  { step: "oracle-capture:demo-cli-stdin", argv: ["node", "run-stdin.mjs", "build/textstats", "samples/hello.txt"] },
  { step: "oracle-verify:demo-cli-file", argv: ["rust/target/release/textstats-rs", "samples/hello.txt"] },
  { step: "oracle-verify:demo-cli-punctuation", argv: ["rust/target/release/textstats-rs", "samples/punctuation.txt"] },
  { step: "oracle-verify:demo-cli-empty", argv: ["rust/target/release/textstats-rs", "samples/empty.txt"] },
  { step: "oracle-verify:demo-cli-stdin", argv: ["node", "run-stdin.mjs", "rust/target/release/textstats-rs", "samples/hello.txt"] }
];

if (!confirmed) {
  console.log("Dry run: --confirmed not provided. No commands were executed and no files were written.");
  console.log("Planned commands (all local, no shell, no network):");
  for (const item of PLANNED_COMMANDS) {
    console.log(`  - ${item.step}: ${JSON.stringify(item.argv)}`);
  }
  console.log("\nRe-run with: node scripts/runPortCaseStudy.mjs --confirmed");
  process.exit(0);
}

// Resolve @modelcontextprotocol/sdk from packages/mcp-server.
const req = createRequire(path.join(repoRoot, "packages", "mcp-server", "package.json"));
const { Client } = req("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = req("@modelcontextprotocol/sdk/client/stdio.js");

const ORACLES = [
  {
    id: "demo-cli-file",
    captureArgv: ["build/textstats", "samples/hello.txt"],
    verifyArgv: ["rust/target/release/textstats-rs", "samples/hello.txt"]
  },
  {
    id: "demo-cli-punctuation",
    captureArgv: ["build/textstats", "samples/punctuation.txt"],
    verifyArgv: ["rust/target/release/textstats-rs", "samples/punctuation.txt"]
  },
  {
    id: "demo-cli-empty",
    captureArgv: ["build/textstats", "samples/empty.txt"],
    verifyArgv: ["rust/target/release/textstats-rs", "samples/empty.txt"]
  },
  {
    id: "demo-cli-stdin",
    captureArgv: ["node", "run-stdin.mjs", "build/textstats", "samples/hello.txt"],
    verifyArgv: ["node", "run-stdin.mjs", "rust/target/release/textstats-rs", "samples/hello.txt"]
  }
];

function copyFixture(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (
      entry.name === ".migratemate" ||
      entry.name === ".git" ||
      entry.name === "build" ||
      entry.name === "target" ||
      entry.name === "CASE-STUDY.md"
    ) {
      continue;
    }
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyFixture(from, to);
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    }
  }
}

function parseToolPayload(result) {
  const text = result.content?.[0]?.text ?? "";
  try {
    return { isError: Boolean(result.isError), data: JSON.parse(text), raw: text };
  } catch {
    return { isError: Boolean(result.isError), data: null, raw: text };
  }
}

function normalizeTextForCompare(text, scratchDir) {
  return text
    .replaceAll(scratchDir, "<REPO_ROOT>")
    .replace(/"capturedAt":\s*"[^"]+"/g, '"capturedAt": "<TS>"')
    .replace(/"generatedAt":\s*"[^"]+"/g, '"generatedAt": "<TS>"')
    .replace(/"createdAt":\s*"[^"]+"/g, '"createdAt": "<TS>"')
    .replace(/"updatedAt":\s*"[^"]+"/g, '"updatedAt": "<TS>"')
    .replace(/"timestamp":\s*"[^"]+"/g, '"timestamp": "<TS>"')
    .replace(/"reportPath":\s*"[^"]+"/g, '"reportPath": "<REPORT_PATH>"')
    .replace(/verifications\/[0-9TZ-]+-[0-9a-f]+\.json/g, "verifications/<REPORT>.json")
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g, "<TS>");
}

function sanitizePathsForArtifact(value, scratchDir) {
  if (typeof value === "string") {
    return value
      .replaceAll(scratchDir, "<REPO_ROOT>")
      .replace(/verifications\/[0-9TZ-]+-[0-9a-f]+\.json/g, "verifications/<REPORT>.json")
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/g, "<TS>");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePathsForArtifact(item, scratchDir));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizePathsForArtifact(v, scratchDir);
    }
    return out;
  }
  return value;
}

function listFilesRelative(rootDir, baseDir = rootDir) {
  if (!fs.existsSync(rootDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const full = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFilesRelative(full, baseDir));
    } else if (entry.isFile()) {
      results.push(path.relative(baseDir, full).replaceAll("\\", "/"));
    }
  }
  return results.sort();
}

function copyTree(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to);
    }
  }
}

function canonicalWorkspaceSnapshot(dir, scratchDir) {
  const files = listFilesRelative(dir);
  const map = new Map();
  for (const rel of files) {
    // Normalize verification report filename (timestamp + nonce) for semantic compare.
    const key = rel.replace(/verifications\/[0-9TZ-]+-[0-9a-f]+\.json$/, "verifications/<REPORT>.json");
    const content = fs.readFileSync(path.join(dir, rel), "utf8");
    map.set(key, normalizeTextForCompare(content, scratchDir));
  }
  return map;
}

function compareWorkspaceSnapshots(existingDir, newDir, scratchDir) {
  if (!fs.existsSync(existingDir)) return { identical: false, diffs: ["committed workspace missing"] };
  const existingMap = canonicalWorkspaceSnapshot(existingDir, scratchDir);
  const newMap = canonicalWorkspaceSnapshot(newDir, scratchDir);
  const keys = new Set([...existingMap.keys(), ...newMap.keys()]);
  const diffs = [];
  for (const key of [...keys].sort()) {
    if (!existingMap.has(key)) {
      diffs.push(`added: ${key}`);
    } else if (!newMap.has(key)) {
      diffs.push(`removed: ${key}`);
    } else if (existingMap.get(key) !== newMap.get(key)) {
      diffs.push(`changed: ${key}`);
    }
  }
  return { identical: diffs.length === 0, diffs };
}

function writeNormalizedText(filePath, scratchDir) {
  const raw = fs.readFileSync(filePath, "utf8");
  const normalized = raw.replaceAll(scratchDir, "<REPO_ROOT>");
  fs.writeFileSync(filePath, normalized, "utf8");
}

function replaceRepoPathInWorkspace(dir, scratchDir) {
  for (const rel of listFilesRelative(dir)) {
    const full = path.join(dir, rel);
    // Keep oracle stdout/stderr/exit-code artifacts untouched byte-for-byte.
    if (rel.startsWith("oracles/") && !rel.endsWith(".json")) {
      continue;
    }
    writeNormalizedText(full, scratchDir);
  }
}

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "mm-c99-case-study-"));
const scratchDir = path.join(tmpRoot, "c99-port-demo");
const isolatedCacheDir = path.join(tmpRoot, "cache");

try {
  copyFixture(fixtureSrc, scratchDir);
  fs.mkdirSync(isolatedCacheDir, { recursive: true });

  // 1. Initialize deterministic git history inside scratch copy.
  const historyOut = execFileSync("node", ["make-history.mjs", scratchDir], {
    cwd: scratchDir,
    encoding: "utf8"
  });
  const historyInfo = JSON.parse(historyOut.trim());

  // 2. Build C99 binary + ASan/UBSan binary and run sanitizer pre-check.
  execFileSync("make", ["-C", scratchDir, "all", "sanitize"], { encoding: "utf8" });
  const sanitizerRuns = [
    { name: "hello.txt", argv: ["build/textstats-san", "samples/hello.txt"] },
    { name: "punctuation.txt", argv: ["build/textstats-san", "samples/punctuation.txt"] },
    { name: "empty.txt", argv: ["build/textstats-san", "samples/empty.txt"] },
    { name: "stdin(hello.txt)", argv: ["node", "run-stdin.mjs", "build/textstats-san", "samples/hello.txt"] }
  ];
  const sanitizerResults = sanitizerRuns.map((run) => {
    const stdout = execFileSync(run.argv[0], run.argv.slice(1), {
      cwd: scratchDir,
      encoding: "utf8"
    });
    return { name: run.name, argv: run.argv, exitCode: 0, stdout: stdout.trim() };
  });

  // 3. Connect MCP stdio client against the built server (offline isolated cache).
  const transport = new StdioClientTransport({
    command: "node",
    args: [serverEntry],
    env: { ...process.env, MIGRATEMATE_CACHE_DIR: isolatedCacheDir }
  });
  const client = new Client({ name: "migratemate-case-study-driver", version: "0.1.0" });
  await client.connect(transport);

  async function callTool(name, args) {
    const result = await client.callTool({ name, arguments: args });
    return parseToolPayload(result);
  }

  const analysis = await callTool("analyze_repository", { repoPath: scratchDir });
  const hotspots = await callTool("analyze_hotspots", { repoPath: scratchDir, maxCommits: 50, maxResults: 10 });
  const deps = await callTool("map_dependencies", { repoPath: scratchDir, maxEdges: 200 });
  const portPlanAuto = await callTool("generate_port_plan", {
    repoPath: scratchDir,
    targetEcosystem: "rust",
    strategy: "strangler-fig",
    unitGranularity: "module"
  });
  const portPlan = await callTool("generate_port_plan", {
    repoPath: scratchDir,
    sourceEcosystem: "c",
    targetEcosystem: "rust",
    strategy: "strangler-fig",
    unitGranularity: "module"
  });
  const recDefault = await callTool("recommend_recipes", { repoPath: scratchDir, ecosystem: "c", includeDrafts: false });
  const recDrafts = await callTool("recommend_recipes", { repoPath: scratchDir, ecosystem: "c", includeDrafts: true });
  const seams = await callTool("suggest_seams", { repoPath: scratchDir, maxFiles: 10 });

  // Capture golden masters BEFORE building Rust (note: rust/ source already exists in fixture;
  // build outputs are gitignored so git tree stays clean).
  const oracleCaptures = [];
  for (const oracle of ORACLES) {
    const cap = await callTool("capture_golden_master", {
      repoPath: scratchDir,
      id: oracle.id,
      command: oracle.captureArgv,
      normalizers: [],
      stabilityRuns: 2,
      overwrite: true,
      confirmed: true
    });
    oracleCaptures.push({ id: oracle.id, isError: cap.isError, result: cap.data ?? cap.raw });
  }

  // 4. Test + build Rust crate (offline, std-only).
  const rustTestOut = execFileSync(
    "cargo",
    ["test", "--manifest-path", path.join(scratchDir, "rust", "Cargo.toml"), "--offline"],
    { cwd: scratchDir, encoding: "utf8" }
  );
  execFileSync(
    "cargo",
    ["build", "--manifest-path", path.join(scratchDir, "rust", "Cargo.toml"), "--release", "--offline"],
    { cwd: scratchDir, encoding: "utf8" }
  );

  // 5. Verify equivalence for every oracle (zero normalizers).
  const oracleVerifications = [];
  for (const oracle of ORACLES) {
    const ver = await callTool("verify_equivalence", {
      repoPath: scratchDir,
      oracleId: oracle.id,
      command: oracle.verifyArgv,
      confirmed: true
    });
    oracleVerifications.push({ id: oracle.id, isError: ver.isError, result: ver.data ?? ver.raw });
  }

  // 6. Run generate_report(overwrite=true) and assert port-map, contracts, tickets, and oracles survived.
  const reportRes = await callTool("generate_report", {
    repoPath: scratchDir,
    ecosystem: "c",
    includeDrafts: true,
    overwrite: true
  });
  const scratchWs = path.join(scratchDir, ".migratemate");
  const wsFilesAfterReport = listFilesRelative(scratchWs);
  const survivedPortMap = wsFilesAfterReport.includes("port-map.md");
  const survivedContracts = wsFilesAfterReport.some((f) => f.startsWith("contracts/"));
  const survivedPortTickets = wsFilesAfterReport.some((f) => /^tickets\/P-\d+/.test(f));
  const survivedOracles = ORACLES.every((o) =>
    wsFilesAfterReport.includes(`oracles/${o.id}/manifest.json`)
  );

  // 7. Drive real port-ticket flow through update_ticket & verify_checkpoint (no force bypasses!).
  // Use the real first unit's dual-run (P-001) and cutover (P-002) tickets from state.json.
  const stateJson = JSON.parse(fs.readFileSync(path.join(scratchWs, "state.json"), "utf8"));
  const stateTicketIds = (stateJson.tickets ?? []).map((t) => t.id);

  // First: negative demonstration — attempt to mark cutover P-002 done BEFORE dual-run P-001 is done.
  const attemptNegativeCutover = await callTool("update_ticket", {
    repoPath: scratchDir,
    ticketId: "P-002",
    status: "done",
    oracleId: "demo-cli-file"
  });

  // Next: advance P-001 dual-run -> in_progress -> verify_checkpoint -> done.
  const attemptDualRunStart = await callTool("update_ticket", {
    repoPath: scratchDir,
    ticketId: "P-001",
    status: "in_progress",
    oracleId: "demo-cli-file",
    note: "Start dual-run parity check with demo-cli-file oracle."
  });
  const attemptVerifyP001 = await callTool("verify_checkpoint", {
    repoPath: scratchDir,
    ticketId: "P-001",
    checkGitScope: false
  });
  const attemptDualRunDone = await callTool("update_ticket", {
    repoPath: scratchDir,
    ticketId: "P-001",
    status: "done",
    oracleId: "demo-cli-file",
    note: "Dual-run verified equivalent across all 4 zero-normalizer oracles."
  });

  // Then: advance P-002 cutover -> in_progress -> verify_checkpoint -> done.
  const attemptCutoverStart = await callTool("update_ticket", {
    repoPath: scratchDir,
    ticketId: "P-002",
    status: "in_progress",
    oracleId: "demo-cli-file",
    note: "Switch boundary harness to Rust release binary."
  });
  const attemptVerifyP002 = await callTool("verify_checkpoint", {
    repoPath: scratchDir,
    ticketId: "P-002",
    checkGitScope: false
  });
  const attemptCutoverDone = await callTool("update_ticket", {
    repoPath: scratchDir,
    ticketId: "P-002",
    status: "done",
    oracleId: "demo-cli-file",
    note: "Cutover verified equivalent; decommission P-003 intentionally left todo."
  });

  await client.close();

  // Remove ephemeral scratch repoPath references from generated workspace files.
  replaceRepoPathInWorkspace(scratchWs, scratchDir);

  const summary = {
    historyHead: historyInfo.head,
    analysis: sanitizePathsForArtifact(
      {
        ecosystem: analysis.data?.ecosystem,
        ecosystems: analysis.data?.ecosystems,
        languages: analysis.data?.languages,
        runtime: analysis.data?.runtime,
        testing: analysis.data?.testing,
        metrics: analysis.data?.metrics
      },
      scratchDir
    ),
    hotspots: sanitizePathsForArtifact(hotspots.data, scratchDir),
    dependencyGraph: sanitizePathsForArtifact(
      {
        edgeCount: deps.data?.edgeCount,
        entrypoints: deps.data?.entrypoints,
        hubs: deps.data?.hubs,
        orphanCandidates: deps.data?.orphanCandidates,
        cycles: deps.data?.cycles,
        cycleDetails: deps.data?.cycleDetails,
        unresolvedCount: deps.data?.unresolvedCount,
        cBuildInfo: deps.data?.cBuildInfo,
        headerSourcePairs: deps.data?.headerSourcePairs
      },
      scratchDir
    ),
    portPlanAutoDetectBug: {
      sourceEcosystem: portPlanAuto.data?.sourceEcosystem,
      targetEcosystem: portPlanAuto.data?.targetEcosystem,
      supportTier: portPlanAuto.data?.supportTier,
      supportTierReason: portPlanAuto.data?.supportTierReason
    },
    portPlan: sanitizePathsForArtifact(
      {
        sourceEcosystem: portPlan.data?.sourceEcosystem,
        targetEcosystem: portPlan.data?.targetEcosystem,
        supportTier: portPlan.data?.supportTier,
        supportTierReason: portPlan.data?.supportTierReason,
        graphIncomplete: portPlan.data?.graphIncomplete,
        units: (portPlan.data?.units ?? []).map((u) => ({
          rank: u.rank,
          id: u.id,
          files: u.files,
          fanIn: u.fanIn,
          churn: u.churn,
          provisional: u.provisional,
          groupingReason: u.groupingReason,
          boundaryContractPath: u.boundaryContractPath
        })),
        ticketCount: portPlan.data?.tickets?.length ?? 0,
        ticketIds: (portPlan.data?.tickets ?? []).map((t) => t.id),
        knownLimitations: portPlan.data?.knownLimitations
      },
      scratchDir
    ),
    recommendations: {
      defaultIncludesC99ToRust: (recDefault.data?.recommendations ?? []).some((r) => (r.recipeId ?? r.id) === "c99-to-rust"),
      draftsIncludesC99ToRust: (recDrafts.data?.recommendations ?? []).some((r) => (r.recipeId ?? r.id) === "c99-to-rust"),
      c99ToRustMatch: sanitizePathsForArtifact(
        (recDrafts.data?.recommendations ?? []).find((r) => (r.recipeId ?? r.id) === "c99-to-rust") ?? null,
        scratchDir
      )
    },
    seams: sanitizePathsForArtifact(
      {
        keys: seams.data ? Object.keys(seams.data) : [],
        totalFindings: seams.data?.totalFindings ?? seams.data?.findings?.length ?? 0,
        filesAnalyzed: seams.data?.filesAnalyzed ?? null,
        summary: seams.data?.summary ?? null,
        suggestionsCount: seams.data?.suggestions?.length ?? 0,
        warnings: seams.data?.warnings ?? null
      },
      scratchDir
    ),
    sanitizerResults,
    rustUnitTestsPassed: /test result: ok\. 2 passed/.test(rustTestOut),
    oracles: oracleCaptures.map((cap, idx) => {
      const ver = oracleVerifications[idx];
      return {
        id: cap.id,
        captureStatus: cap.result?.status,
        exitCode: cap.result?.exitCode,
        stable: cap.result?.stability?.stable,
        stabilityRuns: cap.result?.stability?.runs,
        normalizers: cap.result?.manifest?.normalizers,
        gitDirty: cap.result?.manifest?.git?.dirty,
        gitCommitSha: cap.result?.manifest?.git?.commitSha,
        stdoutPreview: cap.result?.stdoutPreview,
        verifyVerdict: ver.result?.verdict,
        verifyReasons: ver.result?.reasons,
        verifyExitCode: ver.result?.actualExitCode,
        stdoutMatch: ver.result?.stdoutDiff?.match,
        stderrMatch: ver.result?.stderrDiff?.match
      };
    }),
    generateReportSurvival: {
      isError: reportRes.isError,
      survivedPortMap,
      survivedContracts,
      survivedPortTickets,
      survivedOracles,
      stateTicketIds
    },
    portGateAttempts: {
      negativeCutoverP002BeforeP001: sanitizePathsForArtifact(attemptNegativeCutover, scratchDir),
      updateP001InProgress: sanitizePathsForArtifact(attemptDualRunStart, scratchDir),
      verifyP001: sanitizePathsForArtifact(attemptVerifyP001, scratchDir),
      updateP001Done: sanitizePathsForArtifact(attemptDualRunDone, scratchDir),
      updateP002InProgress: sanitizePathsForArtifact(attemptCutoverStart, scratchDir),
      verifyP002: sanitizePathsForArtifact(attemptVerifyP002, scratchDir),
      updateP002Done: sanitizePathsForArtifact(attemptCutoverDone, scratchDir)
    }
  };

  fs.writeFileSync(
    path.join(scratchWs, "case-study-summary.json"),
    JSON.stringify(summary, null, 2) + "\n",
    "utf8"
  );

  // Idempotency check: keep existing unmodified committed artifacts if semantically identical.
  const cmp = compareWorkspaceSnapshots(committedWorkspace, scratchWs, scratchDir);
  if (cmp.identical) {
    console.log("IDEMPOTENT: semantic workspace matches committed .migratemate/ (no files rewritten).");
  } else {
    if (fs.existsSync(committedWorkspace)) {
      fs.rmSync(committedWorkspace, { recursive: true, force: true });
    }
    copyTree(scratchWs, committedWorkspace);
    console.log(`UPDATED: wrote .migratemate/ (${cmp.diffs.length} diff entries).`);
  }

  console.log(JSON.stringify(summary, null, 2));
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
