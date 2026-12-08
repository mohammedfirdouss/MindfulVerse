import type { KnipConfig } from "knip";

const config: KnipConfig = {
  // An export that its own file uses isn't dead code.
  ignoreExportsUsedInFile: true,
  workspaces: {
    ".": {
      // Scripts are run by hand; functions are deployed one by one.
      entry: [
        "neon.ts",
        "scripts/*.mjs",
        "functions/{api-keys,daily-verse,delete-account,send-reminders}.ts",
      ],
      // Deno's "npm:" imports are read as a package called npm.
      ignoreDependencies: ["npm"],
    },
    "apps/mobile": {
      // Metro picks .web files itself. Its plugin is off because loading
      // metro.config.js copies all the Qur'an data.
      entry: ["metro.config.js", "src/**/*.web.ts"],
      // npm run doctor needs expo-doctor installed separately.
      ignoreBinaries: ["expo-doctor"],
      // Knip expects this in every Expo app; this one has no live updates.
      ignoreDependencies: ["expo-updates"],
      metro: false,
    },
    "apps/promo": { entry: ["scripts/*.mjs"] },
    // Only this repo uses core, so its exports must be used here too.
    "packages/core": { includeEntryExports: true },
  },
};

export default config;
