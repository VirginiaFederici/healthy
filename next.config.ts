import type { NextConfig } from "next";

// Cache Components is off on purpose: almost every screen is per-user and reads
// the auth cookie, so a static shell buys little. See docs/decisions.md (D-012).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
