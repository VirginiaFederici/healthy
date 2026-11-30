import { defineConfig, devices } from "@playwright/test";

// The web version of Nutri (web-dist/) against the LOCAL Supabase stack: real sign-in with a code
// from the local Mailpit inbox, real database with RLS. No AI calls.
export default defineConfig({
  testDir: "tests/web",
  reporter: process.env.CI ? [["github"]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    locale: "es-AR",
    timezoneId: "America/Argentina/Cordoba",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/build-web.mjs && node scripts/serve-web.mjs",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});
