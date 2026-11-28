import type { NextConfig } from "next";

// Cache Components is off on purpose: almost every screen is per-user and reads
// the auth cookie, so a static shell buys little. See docs/decisions.md (D-012).
const nextConfig: NextConfig = {
  // Keep the dev-only Next.js badge away from the bottom navigation bar.
  devIndicators: { position: "top-right" },
  // Dev only: lets a phone on the same wifi open the dev server by the Mac's IP
  // (DEV_ALLOWED_ORIGINS=192.168.0.10 in .env.local). Has no effect in production.
  allowedDevOrigins: (process.env.DEV_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean),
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
