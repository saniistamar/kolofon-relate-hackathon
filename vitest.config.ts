import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "article/src/**/*.test.ts", "article/src/**/*.test.tsx"],
    testTimeout: 120_000,
    environment: "node"
  }
})
