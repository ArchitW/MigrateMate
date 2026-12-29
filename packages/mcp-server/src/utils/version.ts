/**
 * Extracts the leading integer major version from a version string or simple
 * range (for example "^1.12.4" -> 1). Returns undefined when no digits exist.
 */
export function parseMajorVersion(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const match = /(\d+)/.exec(value.replace(/^[\s^~>=<v]+/, ""));
  return match?.[1] ? Number.parseInt(match[1], 10) : undefined;
}
