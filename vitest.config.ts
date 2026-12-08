import { defineConfig } from "vitest/config";

// One vitest run for the whole repo: the shared core, the apps, the Neon
// edge-function logic and the bundled Qur'an data. Playwright specs (apps/web/e2e) run via
// `npm run test:e2e`, not vitest — the include globs keep the runners apart.
export default defineConfig({
  test: {
    exclude: ["**/node_modules/**", "**/dist/**"],
    include: [
      "packages/*/**/*.test.{ts,tsx}",
      "apps/*/src/**/*.test.{ts,tsx}",
      "functions/**/*.test.ts",
      "backup/**/*.test.ts",
      "scripts/**/*.test.mjs",
    ],
  },
});
