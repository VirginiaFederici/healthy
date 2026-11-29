import { defineConfig, devices } from "@playwright/test";

// Tests the claude.ai artifact page locally with a fake viewer runtime (tests/artifact/fake-claude.js).
export default defineConfig({
  testDir: "tests/artifact",
  reporter: process.env.CI ? [["github"]] : "list",
  use: { locale: "es-AR", timezoneId: "America/Argentina/Cordoba", trace: "retain-on-failure" },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});
