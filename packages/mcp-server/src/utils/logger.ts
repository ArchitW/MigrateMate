export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_WEIGHTS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

const LOG_LEVEL_ENV = "MIGRATEMATE_LOG_LEVEL";

function currentLevel(): LogLevel {
  const raw = process.env[LOG_LEVEL_ENV]?.toLowerCase();
  if (raw && raw in LEVEL_WEIGHTS) {
    return raw as LogLevel;
  }
  return "info";
}

function write(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
  if (LEVEL_WEIGHTS[level] < LEVEL_WEIGHTS[currentLevel()]) {
    return;
  }
  const suffix = meta ? ` ${JSON.stringify(meta)}` : "";
  process.stderr.write(`[migratemate] [${level}] ${message}${suffix}\n`);
}

/**
 * Writes a debug message to stderr when the log level allows it.
 */
export function debug(message: string, meta?: Record<string, unknown>): void {
  write("debug", message, meta);
}

/**
 * Writes an info message to stderr when the log level allows it.
 */
export function info(message: string, meta?: Record<string, unknown>): void {
  write("info", message, meta);
}

/**
 * Writes a warning message to stderr when the log level allows it.
 */
export function warn(message: string, meta?: Record<string, unknown>): void {
  write("warn", message, meta);
}

/**
 * Writes an error message to stderr when the log level allows it.
 */
export function error(message: string, meta?: Record<string, unknown>): void {
  write("error", message, meta);
}

/**
 * Logger functions grouped in one object.
 */
export const logger = { debug, info, warn, error };
