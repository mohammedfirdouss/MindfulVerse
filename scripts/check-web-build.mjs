// Fails when the built web app is missing a file it needs to start, install or
// work offline. A missing file isn't a 404 on the live site: every unknown
// address returns index.html, so nothing else notices.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const DIST = path.resolve(import.meta.dirname, "../apps/web/dist");
const read = (file) => readFileSync(path.join(DIST, file), "utf-8");

const html = read("index.html");
const linked = [...html.matchAll(/(?:src|href)="\/(?<file>[^"?#]+\.\w+)"/gu)]
  .map((m) => m.groups.file)
  // Vercel adds its own scripts when it serves the site.
  .filter((file) => !file.startsWith("_vercel/"));
const needed = new Set([
  ...linked,
  "manifest.webmanifest",
  "registerSW.js",
  "sw.js",
]);
const missing = [...needed].filter((f) => !existsSync(path.join(DIST, f)));

if (missing.length === 0) {
  for (const { src } of JSON.parse(read("manifest.webmanifest")).icons) {
    if (!existsSync(path.join(DIST, src))) {
      missing.push(src);
    }
  }
  if (!read("registerSW.js").includes("/sw.js")) {
    missing.push("the sw.js registration in registerSW.js");
  }
  if (!read("sw.js").includes("index.html")) {
    missing.push("the offline copy of index.html in sw.js");
  }
}

if (missing.length > 0) {
  console.error(`The web build is missing: ${missing.join(", ")}`);
  process.exit(1);
}
console.log(`Web build OK: ${needed.size} files it needs are all there`);
