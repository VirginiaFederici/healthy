import type { NextConfig } from "next";

// Cache Components is off on purpose: almost every screen is per-user and reads
// the auth cookie, so a static shell buys little. See docs/decisions.md (D-012).
const nextConfig: NextConfig = {
  // Keep the dev-only Next.js badge away from the bottom navigation bar.
  devIndicators: { position: "top-right" },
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
