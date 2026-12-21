import { defineConfig } from "@playwright/test";

// Two specs against the built app. signed-out.spec.ts runs in CI and can only
// reach localhost. account-sync.spec.ts uses the real backend and skips
// without credentials; see README.md "Accounts and sync".
export default defineConfig({
  expect: { timeout: 15_000 },
  fullyParallel: false,
  projects: [
    {
      name: "signed-out",
      testMatch: "signed-out.spec.ts",
      use: {
        browserName: "chromium",
        launchOptions: {
          // Unlike page.route, this covers the service worker's requests too.
          args: [
            "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost",
            "--no-proxy-server",
          ],
        },
      },
    },
    {
      name: "account",
      testMatch: "account-sync.spec.ts",
      use: { browserName: "chromium" },
    },
  ],
  retries: 0,
  testDir: "./e2e",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:4173",
    trace: "on-first-retry",
  },
  webServer: {
    command: "npm run build && npm run preview",
    port: 4173,
    // A server left running would test an old build.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
