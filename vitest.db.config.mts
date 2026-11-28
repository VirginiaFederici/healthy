import { defineConfig } from "vitest/config";

// Database/security tests: run against the LOCAL Supabase stack (`npm run db:start`).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["tests/db/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
