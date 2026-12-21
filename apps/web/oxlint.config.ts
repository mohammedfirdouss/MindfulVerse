import { defineConfig } from "oxlint";
import playwright from "ultracite/oxlint/playwright";

import root from "../../oxlint.config.ts";

// Oxlint lints each file with its nearest config alone, so this extends the
// root config and repeats the properties that extends doesn't carry over.
export default defineConfig({
  env: root.env,
  extends: [root, playwright],
  ignorePatterns: root.ignorePatterns,
  overrides: [
    {
      // Tests may compare the two apps.
      excludeFiles: ["**/*.test.{ts,tsx}"],
      files: ["**"],
      rules: {
        // no-restricted-imports doesn't see require().
        "typescript/no-require-imports": "error",
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                message:
                  "apps/web must not import apps/mobile. Put shared code in packages/core.",
                regex:
                  "\\.\\./(?:apps/)?mobile(?:/|$)|^@mindfulverse/mobile(?:/|$)",
              },
            ],
          },
        ],
      },
    },
  ],
  settings: root.settings,
});
