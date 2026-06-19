import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    fileParallelism: false,
    setupFiles: ["src/__tests__/dotenv-setup.ts"],
    coverage: {
      provider: "v8",
      include: ["src/services/rate-calculator.ts", "src/services/holidays.ts"],
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 90,
        statements: 90,
      },
    },
  },
});
