import path from "node:path";
import { minimatch } from "minimatch";

export const SOURCE_SCAN_IGNORE = [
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

export const SOURCE_EXTENSIONS = new Set([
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
  ".rs",
  ".c",
  ".h"
]);

export const TEST_PATH_HINT =
  /(?:^|\/)(?:tests?|spec|__tests__)\/|(?:\.test\.|\.spec\.|Test\.php$|Test\.java$|_test\.py$|_test\.go$)/i;

/**
 * Returns true when a repo-relative POSIX path matches ignored vendor, build, or minified paths.
 */
export function isIgnoredSourcePath(relPath: string): boolean {
  const normalized = relPath.split(path.sep).join("/").replace(/^\.\//, "");
  return SOURCE_SCAN_IGNORE.some((pattern) => minimatch(normalized, pattern, { dot: true }));
}

/**
 * Returns true when a repo-relative POSIX path is a recognized non-test source file.
 */
export function isProductionSourceFile(relPath: string): boolean {
  if (isIgnoredSourcePath(relPath) || TEST_PATH_HINT.test(relPath)) {
    return false;
  }
  return SOURCE_EXTENSIONS.has(path.extname(relPath).toLowerCase());
}
