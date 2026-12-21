import fs from "node:fs";
import path from "node:path";

const listFiles = (dir) =>
  fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    // Finder adds these; they are not data.
    .filter((file) => path.basename(file) !== ".DS_Store");

const sameFile = (a, b) =>
  fs.existsSync(a) &&
  fs.existsSync(b) &&
  fs.readFileSync(a).equals(fs.readFileSync(b));

/**
 * Builds into `work`, checks the result, and only then swaps it in for `live`.
 * If anything fails before the swap, `live` stays as it was. The swap is two
 * renames (so `work` must be on the same disk); if the process is killed
 * between them, the next run puts the old data back.
 * Returns the files that changed.
 */
export function replaceData({ build, check, handmade, live, work }) {
  const next = path.join(work, "next");
  const previous = path.join(work, "previous");

  // The last run was killed between the two renames.
  if (!fs.existsSync(live) && fs.existsSync(previous)) {
    fs.renameSync(previous, live);
  }
  fs.rmSync(work, { force: true, recursive: true });
  fs.mkdirSync(next, { recursive: true });

  build(next);
  for (const file of handmade) {
    fs.copyFileSync(path.join(live, file), path.join(next, file));
  }
  check(next);

  const changed = [...new Set([...listFiles(live), ...listFiles(next)])]
    .filter((file) => !sameFile(path.join(live, file), path.join(next, file)))
    .sort();
  const edited = handmade.filter((file) => changed.includes(file));
  if (edited.length > 0) {
    throw new Error(
      `${edited.join(", ")} changed during the build. Run it again.`
    );
  }

  if (changed.length > 0) {
    fs.renameSync(live, previous);
    try {
      fs.renameSync(next, live);
    } catch (error) {
      fs.renameSync(previous, live);
      throw error;
    }
  }
  fs.rmSync(work, { force: true, recursive: true });
  return changed;
}
