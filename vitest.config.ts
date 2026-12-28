import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The guard tests in .claude/ use Node's own test runner and fail here.
    include: ["packages/**/*.test.ts", "tooling/**/*.test.ts"],
  },
});
