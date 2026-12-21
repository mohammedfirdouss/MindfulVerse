import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import type { Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// pdf-lib carries the metrics of Helvetica, Times and the other built-in PDF
// fonts, about 100 KB to download. The journal PDF embeds its own faces and
// never uses them, so they are left out; drawing with one would throw.
const isUnusedPdfFont = (id: string) =>
  id.includes("@pdf-lib/standard-fonts/") &&
  id.endsWith(".compressed.json") &&
  !id.endsWith("all-encodings.compressed.json");
const withoutUnusedPdfFonts: Plugin = {
  enforce: "pre",
  load: (id) => (isUnusedPdfFont(id) ? '""' : null),
  name: "without-unused-pdf-fonts",
};

// Offline-first PWA. Quran data lives in /public/data and is fetched at runtime,
// then cached by the service worker so the app works fully offline after first load.
export default defineConfig({
  // The PDF export (pdf-lib and its fonts) is one large chunk, loaded only
  // when someone exports their journal. Everything else is well under this.
  build: {
    chunkSizeWarningLimit: 1100,
    // The browsers Vite 5 built for; Vite 8 alone would drop older phones.
    target: ["es2020", "edge88", "firefox78", "chrome87", "safari14"],
  },
  envDir: "../..", // resolved against this app root
  // Only these Neon names, in full: the same file holds the database password.
  envPrefix: [
    "VITE_",
    "NEON_AUTH_BASE_URL",
    "NEON_BRANCH_ID",
    "NEON_DATA_API_URL",
    "NEON_FUNCTION_HOST_SUFFIX",
  ],
  plugins: [
    react(),
    withoutUnusedPdfFonts,
    VitePWA({
      registerType: "autoUpdate",
      // Registering the service worker can wait until the page has parsed.
      injectRegister: "script-defer",
      includeAssets: ["favicon.svg"],
      manifest: {
        background_color: "#f4f5f8",
        description:
          "Quranic contemplation: tadabbur, daily check-in, journaling.",
        display: "standalone",
        icons: [
          {
            purpose: "any",
            sizes: "192x192",
            src: "mark-v2-192.png",
            type: "image/png",
          },
          {
            purpose: "any",
            sizes: "512x512",
            src: "mark-v2-512.png",
            type: "image/png",
          },
          {
            purpose: "maskable",
            sizes: "512x512",
            src: "mark-v2-512.png",
            type: "image/png",
          },
        ],
        name: "MindfulVerse",
        short_name: "MindfulVerse",
        start_url: "/",
        theme_color: "#2a3a8c",
      },
      // Custom SW (src/sw.ts) handles precache + /data runtime caching (parity
      // with the previous generateSW config) plus push/notificationclick.
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      injectManifest: {
        // The front page's screenshot too, so it opens offline. A browser
        // picks the AVIF or WebP; the PNG is only for ones that take neither.
        globPatterns: ["**/*.{js,css,html,svg,woff2}", "front/*.{avif,webp}"],
        // The journal PDF builder (pdf-lib + fontkit, ~500KB gzipped) loads on
        // demand only — don't make every install download it up front.
        globIgnores: ["**/journalPdf-*.js"],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
});
