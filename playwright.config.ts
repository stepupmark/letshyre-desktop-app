import { defineConfig } from "@playwright/test";

// Drives the E2E build against the mock backend. Native lockdown is covered on staging devices.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 5 * 60_000,
  workers: 1,
  reporter: "list",
  use: { trace: "retain-on-failure", screenshot: "only-on-failure", actionTimeout: 15_000 },
  outputDir: "test-results",
  // CI machines draw text edges differently, so the pictures are compared only on a developer's PC.
  ignoreSnapshots: Boolean(process.env["CI"]),
  webServer: {
    command: "node scripts/mock-backend.ts",
    url: "http://127.0.0.1:4010/mock/recordings",
    reuseExistingServer: false,
  },
});
