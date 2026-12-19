import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

export type ToolResult = {
  content: CallToolResult["content"];
  structuredContent: Record<string, unknown>;
};

/**
 * Converts a tool output object into an MCP tool result with structured
 * content and a JSON text fallback.
 */
export function toToolResult(payload: object): ToolResult {
  const structuredContent = payload as Record<string, unknown>;
  return {
    content: [{ type: "text", text: JSON.stringify(structuredContent) }],
    structuredContent
  };
}
