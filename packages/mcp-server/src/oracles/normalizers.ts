import { ERROR_CODES, MigrateMateError } from "../utils/errors.js";

export const MAX_NORMALIZATION_REMOVAL_FRACTION = 0.5;

export type NormalizerRule =
  | { kind: "iso-timestamp" }
  | { kind: "uuid" }
  | { kind: "repo-path" }
  | { kind: "sort-lines" }
  | { kind: "regex"; pattern: string; replacement: string; flags?: string };

export interface NormalizationResult {
  text: string;
  originalBytes: number;
  removedBytes: number;
  removedFraction: number;
}

const ISO_TIMESTAMP_REGEX = /\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:?\d{2})\b/g;
const UUID_REGEX = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

/**
 * Validates normalizer rules before saving them into an oracle manifest.
 */
export function validateNormalizerRules(rules: readonly NormalizerRule[]): void {
  for (const rule of rules) {
    if (rule.kind === "regex") {
      try {
        const flags = rule.flags ?? "g";
        new RegExp(rule.pattern, flags);
      } catch (error) {
        throw new MigrateMateError(
          ERROR_CODES.INVALID_INPUT,
          `Invalid regex normalizer pattern "${rule.pattern}": ${error instanceof Error ? error.message : "unknown error"}`
        );
      }
    }
  }
}

/**
 * Applies only the explicitly declared normalizer rules in order and measures
 * how much content was removed so over-aggressive normalization can trigger
 * an inconclusive verdict.
 */
export function applyNormalizers(
  input: string,
  rules: readonly NormalizerRule[],
  repoPath: string
): NormalizationResult {
  const originalBytes = Buffer.byteLength(input, "utf8");
  let text = input;

  for (const rule of rules) {
    switch (rule.kind) {
      case "iso-timestamp":
        text = text.replace(ISO_TIMESTAMP_REGEX, "<TIMESTAMP>");
        break;
      case "uuid":
        text = text.replace(UUID_REGEX, "<UUID>");
        break;
      case "repo-path":
        if (repoPath.length > 0) {
          text = text.split(repoPath).join("<REPO_PATH>");
        }
        break;
      case "sort-lines": {
        const hasTrailingNewline = text.endsWith("\n");
        const lines = (hasTrailingNewline ? text.slice(0, -1) : text).split(/\r?\n/);
        lines.sort((a, b) => a.localeCompare(b));
        text = lines.join("\n") + (hasTrailingNewline ? "\n" : "");
        break;
      }
      case "regex": {
        const flags = rule.flags ?? "g";
        const regex = new RegExp(rule.pattern, flags);
        text = text.replace(regex, rule.replacement);
        break;
      }
    }
  }

  const finalBytes = Buffer.byteLength(text, "utf8");
  const removedBytes = Math.max(0, originalBytes - finalBytes);
  const removedFraction = originalBytes === 0 ? 0 : removedBytes / originalBytes;

  return {
    text,
    originalBytes,
    removedBytes,
    removedFraction
  };
}
