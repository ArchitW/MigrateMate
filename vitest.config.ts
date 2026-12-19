import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: ["packages/*"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["packages/*/src/**/*.ts"],
      exclude: ["**/dist/**", "**/node_modules/**", "**/tests/**"],
      reportsDirectory: "./coverage"
    }
  }
});
