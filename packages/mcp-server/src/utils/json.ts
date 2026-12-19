import { MigrateMateError, ERROR_CODES, type MigrateMateErrorCode } from "./errors.js";

export interface ParseJsonOptions {
  code?: MigrateMateErrorCode;
  message?: string;
  details?: Record<string, unknown>;
}

export interface StringifyJsonOptions {
  space?: number;
}

/**
 * Parses JSON text. Throws a MigrateMateError with the given code when the
 * text is not valid JSON.
 */
export function parseJson<T = unknown>(text: string, options: ParseJsonOptions = {}): T {
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown parse error";
    throw new MigrateMateError(
      options.code ?? ERROR_CODES.INTERNAL_ERROR,
      options.message ?? `Invalid JSON: ${reason}`,
      options.details
    );
  }
}

/**
 * Serializes a value to JSON. Throws a MigrateMateError when the value cannot
 * be serialized, for example on circular references.
 */
export function stringifyJson(value: unknown, options: StringifyJsonOptions = {}): string {
  try {
    return JSON.stringify(value, null, options.space ?? 2);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "Unknown stringify error";
    throw new MigrateMateError(ERROR_CODES.INTERNAL_ERROR, `Cannot serialize JSON: ${reason}`);
  }
}
