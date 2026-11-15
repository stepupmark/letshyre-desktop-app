import { defineConfig } from "@playwright/test";

// Drives the built app (pnpm build first) against the mock backend. The interview locks
// the machine while it runs.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 5 * 60_000,
  workers: 1,
  reporter: "list",
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
  outputDir: "test-results",
  webServer: {
    command: "node scripts/mock-backend.ts",
    url: "http://127.0.0.1:4010/mock/recordings",
    reuseExistingServer: true,
  },
});
