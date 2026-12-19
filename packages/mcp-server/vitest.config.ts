import { defineConfig, mergeConfig } from "vitest/config";
import rootConfig from "../../vitest.config.ts";

const { test: { projects: _projects, ...rootTest }, ...rootRest } = rootConfig;

export default mergeConfig(
  { ...rootRest, test: rootTest },
  defineConfig({
    test: {
      name: "mcp-server",
      include: ["tests/**/*.test.ts"],
      coverage: {
        include: ["src/**/*.ts"],
        exclude: ["**/dist/**", "**/node_modules/**", "**/tests/**"],
        reportsDirectory: "../../coverage"
      }
    }
  })
);
