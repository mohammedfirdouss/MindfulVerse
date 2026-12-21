// Data that is not bundled with the app but read from the website on first
// use, then kept on the phone. As-Sa'di's Arabic tafsir is 5.7 MB over 114
// files and only some readers choose it, so it stays off the install.
// scripts/sync-data.mjs skips the same folders: keep the two in step.

/** Folders under the data root that are fetched, not bundled. */
const REMOTE_DIRS = ["tafsir-saadi/"] as const;

/** Bumped when the fetched data changes, so phones drop their old copies.
 *  As-Sa'di's QUL version (packages/core/tafsirCredit.ts). */
export const REMOTE_DATA_VERSION = "saadi-1697223173";

/** The website's data root, the same files web reads. */
export const DEFAULT_DATA_BASE_URL = "https://mindfulverse.app/data";

export function isRemotePath(path: string): boolean {
  return REMOTE_DIRS.some((dir) => path.startsWith(dir));
}

/** "https://mindfulverse.app/data" + "tafsir-saadi/2.json". */
export function remoteUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/u, "")}/${path}`;
}
