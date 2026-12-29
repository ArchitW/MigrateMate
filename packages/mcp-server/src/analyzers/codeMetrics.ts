import path from "node:path";
import { glob, readFile } from "../utils/fs.js";
import type {
  CodeMetricEntry,
  CodeMetrics,
  MetricSample,
  RepositoryRisk,
  RiskSeverity
} from "./types.js";

const METRIC_SCAN_IGNORE = [
  "**/node_modules/**",
  "**/.git/**",
  "**/vendor/**",
  "**/vendor_old/**",
  "**/vendor-old/**",
  "**/old_vendor/**",
  "**/*_old/**",
  "**/*.bak/**",
  "**/PHPMailer/**",
  "**/mailer/**",
  "**/mpdf/**",
  "**/fpdf/**",
  "**/dompdf/**",
  "**/tcpdf/**",
  "**/dist/**",
  "**/build/**",
  "**/target/**",
  "**/bin/**",
  "**/obj/**",
  "**/.venv/**",
  "**/venv/**",
  "**/__pycache__/**",
  "**/coverage/**",
  "**/.next/**",
  "**/.migratemate/**",
  "**/*.min.js",
  "**/*.bundle.js"
];

const SOURCE_EXTENSIONS = new Set([
  ".php",
  ".js",
  ".mjs",
  ".cjs",
  ".jsx",
  ".ts",
  ".tsx",
  ".py",
  ".rb",
  ".go",
  ".java",
  ".kt",
  ".cs",
  ".rs"
]);

const TEST_PATH_HINT = /(?:^|\/)(?:tests?|spec|__tests__)\/|(?:\.test\.|\.spec\.|Test\.php$|Test\.java$|_test\.py$|_test\.go$)/i;
const SAMPLE_LIMIT = 20;

interface MutableMetric {
  count: number;
  files: Set<string>;
  samples: MetricSample[];
}

function createMutableMetric(): MutableMetric {
  return { count: 0, files: new Set<string>(), samples: [] };
}

function recordHit(metric: MutableMetric, relPath: string, line: number, detail: string): void {
  metric.count += 1;
  metric.files.add(relPath);
  if (metric.samples.length < SAMPLE_LIMIT) {
    metric.samples.push({ file: relPath, line, detail });
  }
}

function toMetricEntry(metric: MutableMetric): CodeMetricEntry {
  return {
    count: metric.count,
    files: metric.files.size,
    samples: metric.samples
  };
}

function isCommentLine(trimmed: string): boolean {
  return trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("*");
}

function isLikelyPlaceholderSecret(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    lower.includes("example") ||
    lower.includes("changeme") ||
    lower.includes("placeholder") ||
    lower.includes("your-") ||
    lower.includes("your_") ||
    lower.includes("dummy") ||
    lower.includes("redacted") ||
    lower === "test" ||
    lower === "password" ||
    lower === "secret" ||
    /^\*+$/.test(lower)
  );
}

const SQL_CONCAT_PATTERN =
  /(?:'[^'\r\n]*\b(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b[^'\r\n]*'\s*(?:\.|\+)|"[^"\r\n]*\b(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b[^"\r\n]*"\s*(?:\.|\+)|"[^"\r\n]*\b(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b[^"\r\n]*\$[A-Za-z_]|`[^`\r\n]*\b(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM)\b[^`\r\n]*\$\{)/i;

const REDIRECT_HEADER_PATTERN = /(header\s*\(\s*(?:["']\s*location\s*:[^;]+|\$var)\s*\)\s*;)/i;

const SECRET_ASSIGN_PATTERN =
  /(?:\$?(?:smtp_pass|db_?pass(?:word)?|passwd|password|api_?key|apikey|secret_?key|client_?secret|auth_?token)\s*(?:=|:)\s*["']([^"'\r\n]{6,})["']|["'](SG\.[A-Za-z0-9._-]{16,}|AKIA[0-9A-Z]{16}|sk_live_[0-9A-Za-z]{16,})["'])/i;

const PHP_XSS_ECHO_PATTERN = /echo\s+[^;\r\n]*\$_(?:GET|POST|REQUEST|COOKIE)\b/i;
const PHP_SAFE_ESCAPE_PATTERN = /(?:htmlspecialchars|htmlentities|intval|floatval|urlencode|rawurlencode|json_encode)\s*\(/i;
const JS_XSS_PATTERN = /\.innerHTML\s*=|\bdangerouslySetInnerHTML\b|\bdocument\.write\s*\(/;

const DEPRECATED_API_PATTERN =
  /\b(?:mysql_connect|mysql_query|mysql_fetch_assoc|mysql_fetch_array|mysql_select_db|get_magic_quotes_gpc|create_function|ereg|eregi)\s*\(|\bnew\s+Buffer\s*\(/i;

const ERROR_SUPPRESSION_PATTERN = /(?:(?:echo|=|\()\s*@[A-Za-z_$][A-Za-z0-9_]*|\bcatch\s*\([^)]*\)\s*\{\s*\})/;

const CLUTTER_FILE_PATTERN =
  /(?:^|\/)(?:error_log|[^/]*_\.php|\d+\.php|vendor\.zip|[^/]+\.(?:bak|orig|old|zip))$/i;

/**
 * Scans repository source files and returns quantitative security, legacy runtime,
 * test-suppression, and webroot clutter metrics without echoing secrets.
 */
export async function scanCodeMetrics(
  repoPath: string,
  options: { testFiles?: number } = {}
): Promise<CodeMetrics> {
  const files = await glob("**/*", { cwd: repoPath, maxDepth: 6, ignore: METRIC_SCAN_IGNORE });
  const sqlConcatenation = createMutableMetric();
  const unguardedRedirects = createMutableMetric();
  const hardcodedSecrets = createMutableMetric();
  const xssSinks = createMutableMetric();
  const deprecatedRuntimeApis = createMutableMetric();
  const errorSuppression = createMutableMetric();
  const webrootClutter = createMutableMetric();

  let scannedFiles = 0;

  for (const absFile of files) {
    const relPath = path.relative(repoPath, absFile).split(path.sep).join("/");
    if (CLUTTER_FILE_PATTERN.test(relPath)) {
      recordHit(webrootClutter, relPath, 1, `Artifact/backup file in source tree: ${path.basename(relPath)}`);
    }

    const ext = path.extname(absFile).toLowerCase();
    if (!SOURCE_EXTENSIONS.has(ext) || TEST_PATH_HINT.test(relPath)) {
      continue;
    }

    scannedFiles += 1;
    let raw: string;
    try {
      raw = await readFile(absFile);
    } catch {
      continue;
    }

    const lines = raw.split(/\r?\n/);
    let inBlockComment = false;

    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx] ?? "";
      const trimmed = line.trim();
      if (line.length > 1000) {
        // Skip single-line minified/bundled code blobs.
        continue;
      }

      if (inBlockComment) {
        if (line.includes("*/")) {
          inBlockComment = false;
        }
        continue;
      }
      if (trimmed.startsWith("/*") && !trimmed.includes("*/")) {
        inBlockComment = true;
        continue;
      }
      if (isCommentLine(trimmed)) {
        continue;
      }

      if (SQL_CONCAT_PATTERN.test(line)) {
        recordHit(sqlConcatenation, relPath, idx + 1, "SQL string concatenation or interpolation");
      }

      const redirectMatch = REDIRECT_HEADER_PATTERN.exec(line);
      if (redirectMatch?.[1]) {
        const windowText = lines.slice(idx, Math.min(lines.length, idx + 3)).join(" ");
        const afterSemi = windowText.slice(windowText.indexOf(redirectMatch[1]) + redirectMatch[1].length);
        if (!/^\s*(?:exit|die|return)\b/i.test(afterSemi)) {
          recordHit(unguardedRedirects, relPath, idx + 1, "Redirect header missing immediate exit/die");
        }
      }

      const secretMatch = SECRET_ASSIGN_PATTERN.exec(line);
      if (secretMatch) {
        const literal = secretMatch[1] ?? secretMatch[2] ?? "";
        if (literal.length > 0 && !isLikelyPlaceholderSecret(literal)) {
          recordHit(hardcodedSecrets, relPath, idx + 1, "Hardcoded credential or API key literal [REDACTED]");
        }
      }

      if ((ext === ".php" && PHP_XSS_ECHO_PATTERN.test(line) && !PHP_SAFE_ESCAPE_PATTERN.test(line)) ||
          (ext !== ".php" && JS_XSS_PATTERN.test(line))) {
        recordHit(xssSinks, relPath, idx + 1, "Unescaped dynamic HTML output sink");
      }

      if (DEPRECATED_API_PATTERN.test(line)) {
        recordHit(deprecatedRuntimeApis, relPath, idx + 1, "Deprecated or removed runtime API call");
      }

      if (ERROR_SUPPRESSION_PATTERN.test(line)) {
        recordHit(errorSuppression, relPath, idx + 1, "Silent error suppression or empty catch block");
      }
    }
  }

  return {
    scannedFiles,
    testFiles: options.testFiles ?? 0,
    sqlConcatenation: toMetricEntry(sqlConcatenation),
    unguardedRedirects: toMetricEntry(unguardedRedirects),
    hardcodedSecrets: toMetricEntry(hardcodedSecrets),
    xssSinks: toMetricEntry(xssSinks),
    deprecatedRuntimeApis: toMetricEntry(deprecatedRuntimeApis),
    errorSuppression: toMetricEntry(errorSuppression),
    webrootClutter: toMetricEntry(webrootClutter)
  };
}

function formatMetricEvidence(entry: CodeMetricEntry): string[] {
  const head = `${entry.count} occurrence(s) across ${entry.files} file(s)`;
  const samples = entry.samples.slice(0, 5).map((sample) => `${sample.file}:${sample.line} — ${sample.detail}`);
  return [head, ...samples];
}

/**
 * Converts detected code-metric issues into prioritized RepositoryRisk entries.
 */
export function metricsToRisks(metrics: CodeMetrics): RepositoryRisk[] {
  const specs: Array<{
    id: string;
    title: string;
    severity: RiskSeverity;
    entry: CodeMetricEntry;
  }> = [
    {
      id: "sql-concatenation-detected",
      title: "Unparameterized SQL concatenation detected",
      severity: "critical",
      entry: metrics.sqlConcatenation
    },
    {
      id: "unguarded-redirects-detected",
      title: "Redirects missing exit/die termination",
      severity: "critical",
      entry: metrics.unguardedRedirects
    },
    {
      id: "hardcoded-secrets-detected",
      title: "Hardcoded credentials or API keys detected",
      severity: "critical",
      entry: metrics.hardcodedSecrets
    },
    {
      id: "xss-sinks-detected",
      title: "Unescaped dynamic output sinks (XSS risk)",
      severity: "high",
      entry: metrics.xssSinks
    },
    {
      id: "deprecated-runtime-apis",
      title: "Deprecated or removed runtime APIs in use",
      severity: "high",
      entry: metrics.deprecatedRuntimeApis
    },
    {
      id: "error-suppression-detected",
      title: "Silent error suppression detected",
      severity: "medium",
      entry: metrics.errorSuppression
    },
    {
      id: "webroot-clutter-detected",
      title: "Backup scripts, archives, or logs in source tree",
      severity: "medium",
      entry: metrics.webrootClutter
    }
  ];

  return specs
    .filter((spec) => spec.entry.count > 0)
    .map((spec) => ({
      id: spec.id,
      title: spec.title,
      severity: spec.severity,
      evidence: formatMetricEvidence(spec.entry)
    }));
}
