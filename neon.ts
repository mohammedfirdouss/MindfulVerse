import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  dataApi: true,
  functions: {
    apikeys: { name: "API keys", source: "functions/api-keys.ts" },
    dailyverse: { name: "Daily verse", source: "functions/daily-verse.ts" },
    deleteaccount: {
      name: "Delete account",
      source: "functions/delete-account.ts",
    },
    recitation: {
      env: {
        QF_CLIENT_ID: { required: true, value: process.env.QF_CLIENT_ID },
        QF_CLIENT_SECRET: {
          required: true,
          value: process.env.QF_CLIENT_SECRET,
        },
        // "production" in production; anything else uses prelive.
        QF_ENV: { required: false, value: process.env.QF_ENV },
      },
      name: "Recitation",
      source: "functions/recitation.ts",
    },
    reflections: {
      env: {
        QF_CLIENT_ID: { required: true, value: process.env.QF_CLIENT_ID },
        QF_CLIENT_SECRET: {
          required: true,
          value: process.env.QF_CLIENT_SECRET,
        },
        // "production" in production; anything else uses prelive.
        QF_ENV: { required: false, value: process.env.QF_ENV },
      },
      name: "Reflections",
      source: "functions/reflections.ts",
    },
    sendreminders: {
      env: {
        EXPO_ACCESS_TOKEN: {
          required: false,
          value: process.env.EXPO_ACCESS_TOKEN,
        },
        VAPID_PRIVATE_KEY: {
          required: true,
          value: process.env.VAPID_PRIVATE_KEY,
        },
        VAPID_PUBLIC_KEY: {
          required: true,
          value: process.env.VITE_VAPID_PUBLIC_KEY,
        },
      },
      name: "Send reminders",
      source: "functions/send-reminders.ts",
    },
  },
  triggers: {
    reminders: {
      // Each run wakes the database, which has a monthly limit on Neon Free.
      cron: "*/30 * * * *",
      function: "sendreminders",
      type: "schedule",
    },
  },
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
