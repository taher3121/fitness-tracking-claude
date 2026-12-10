import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.js"],
    globalSetup: ["tests/setup/global-setup.js"],
    testTimeout: 20000,
    hookTimeout: 60000,
  },
});
