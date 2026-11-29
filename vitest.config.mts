import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Unit tests: pure logic, no network, no database.
export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "claude-app/**/*.test.js"],
    environment: "node",
  },
});
