// The separate "mindfulverse-backup" project. It has no Auth, Data API or files.
import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  functions: {
    savecopy: {
      env: {
        SOURCE_DATABASE_URL: {
          required: true,
          value: process.env.SOURCE_DATABASE_URL,
        },
      },
      name: "Save copy",
      source: "save-copy.ts",
    },
  },
  triggers: {
    // Together with a reminder run, so the main database is awake already.
    hourly: { cron: "0 * * * *", function: "savecopy", type: "schedule" },
  },
});
