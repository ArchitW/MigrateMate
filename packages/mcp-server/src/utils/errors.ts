import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/**
 * Error code constants for MigrateMate.
 * Values follow 04-architecture.md §21.3 and 03-tdd.md §14.2.
 */
export const ERROR_CODES = {
  INVALID_REPO_PATH: "INVALID_REPO_PATH",
  PACKAGE_JSON_NOT_FOUND: "PACKAGE_JSON_NOT_FOUND",
  PACKAGE_JSON_INVALID: "PACKAGE_JSON_INVALID",
  UNSUPPORTED_ECOSYSTEM: "UNSUPPORTED_ECOSYSTEM",
  RECIPE_INDEX_NOT_FOUND: "RECIPE_INDEX_NOT_FOUND",
  RECIPE_NOT_FOUND: "RECIPE_NOT_FOUND",
  RECIPE_DOWNLOAD_FAILED: "RECIPE_DOWNLOAD_FAILED",
  RECIPE_INDEX_INVALID: "RECIPE_INDEX_INVALID",
  CACHE_READ_FAILED: "CACHE_READ_FAILED",
  CACHE_WRITE_FAILED: "CACHE_WRITE_FAILED",
  CACHE_PATH_UNSAFE: "CACHE_PATH_UNSAFE",
  REPORT_PATH_UNSAFE: "REPORT_PATH_UNSAFE",
  REPORT_FILE_EXISTS: "REPORT_FILE_EXISTS",
  REPORT_WRITE_FAILED: "REPORT_WRITE_FAILED",
  TICKET_NOT_FOUND: "TICKET_NOT_FOUND",
  WORKSPACE_STATE_MISSING: "WORKSPACE_STATE_MISSING",
  TEST_GATE_FAILED: "TEST_GATE_FAILED",
  NETWORK_REQUEST_FAILED: "NETWORK_REQUEST_FAILED",
  GITHUB_RAW_FETCH_FAILED: "GITHUB_RAW_FETCH_FAILED",
  DEPENDENCY_NOT_FOUND: "DEPENDENCY_NOT_FOUND",
  SKILL_TEMPLATE_MISSING: "SKILL_TEMPLATE_MISSING",
  SKILL_INVALID: "SKILL_INVALID",
  SKILL_RESEARCH_REQUIRED: "SKILL_RESEARCH_REQUIRED",
  SKILL_EXISTS: "SKILL_EXISTS",
  GIT_COMMAND_FAILED: "GIT_COMMAND_FAILED",
  SKILL_PUSH_FAILED: "SKILL_PUSH_FAILED",
  GITHUB_PR_FAILED: "GITHUB_PR_FAILED",
  INVALID_INPUT: "INVALID_INPUT",
  UNKNOWN_TOOL: "UNKNOWN_TOOL",
  NOT_IMPLEMENTED: "NOT_IMPLEMENTED",
  INTERNAL_ERROR: "INTERNAL_ERROR"
} as const;

export type MigrateMateErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/**
 * Typed error used by domain modules. The message must be actionable and
 * must not contain secrets or source code.
 */
export class MigrateMateError extends Error {
  readonly code: MigrateMateErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: MigrateMateErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "MigrateMateError";
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }

  toJSON(): { code: MigrateMateErrorCode; message: string; details?: Record<string, unknown> } {
    return {
      code: this.code,
      message: this.message,
      ...(this.details ? { details: this.details } : {})
    };
  }
}

/**
 * Returns true when the value is a MigrateMateError.
 */
export function isMigrateMateError(error: unknown): error is MigrateMateError {
  return error instanceof MigrateMateError;
}

export type ToolErrorPayload = {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
};

export type ToolErrorResult = {
  content: CallToolResult["content"];
  structuredContent: ToolErrorPayload;
  isError: true;
};

/**
 * Converts any thrown error into an MCP-friendly structured error result.
 */
export function toToolError(error: unknown): ToolErrorResult {
  const payload: ToolErrorPayload = isMigrateMateError(error)
    ? { error: error.toJSON() }
    : {
        error: {
          code: ERROR_CODES.INTERNAL_ERROR,
          message: error instanceof Error ? error.message : "Unknown error"
        }
      };
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
    structuredContent: payload,
    isError: true
  };
}
