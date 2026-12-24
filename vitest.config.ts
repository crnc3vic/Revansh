import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/.*/**"],
    // One test plays hundreds of matches, and a thorough run 2,000.
    testTimeout: process.env.THOROUGH === "1" ? 15 * 60_000 : 3 * 60_000,
  },
});
