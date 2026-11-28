import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

// Database/security tests: run against the LOCAL Supabase stack (`npm run db:start`).
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    include: ["tests/db/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
