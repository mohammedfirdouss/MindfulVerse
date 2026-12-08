import { defineConfig } from "oxlint";
import reactNative from "ultracite/oxlint/react-native";

import root from "../../oxlint.config.ts";

// Oxlint lints each file with its nearest config alone, so this extends the
// root config and repeats the properties that extends doesn't carry over.
export default defineConfig({
  env: root.env,
  extends: [root, reactNative],
  ignorePatterns: root.ignorePatterns,
  overrides: [
    {
      // Tests may compare the two apps.
      excludeFiles: ["**/*.test.{ts,tsx}"],
      files: ["**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                message:
                  "apps/mobile must not import apps/web. Put shared code in packages/core.",
                regex: "\\.\\./(?:apps/)?web(?:/|$)|^@mindfulverse/web(?:/|$)",
              },
            ],
          },
        ],
      },
    },
    {
      // no-restricted-imports doesn't see require(), so allow only these.
      excludeFiles: ["**/*.test.{ts,tsx}"],
      files: ["app/**", "src/**"],
      rules: {
        "typescript/no-require-imports": [
          "error",
          { allow: ["^(?:\\.\\./)+assets/", "^react-native-mmkv$"] },
        ],
      },
    },
  ],
  settings: root.settings,
});
