import type { ReadJson } from "@mindfulverse/core/data";
// Reads a data file from the website once, then from the phone. Used for the
// folders in REMOTE_DIRS (see remotePaths.ts). The copy lives in the app's
// documents folder, so a surah read once still opens offline; the system may
// not clear it the way it can clear caches.
import { Directory, File, Paths } from "expo-file-system";

import { DATA_BASE_URL } from "../env";
import { downloadText } from "../fetchWithTimeout";
import { REMOTE_DATA_VERSION, remoteUrl } from "./remotePaths";

const ROOT = "remote-data";

let tidied = false;

/** Drops copies saved for an older REMOTE_DATA_VERSION, once per run. */
function dropOldVersions(): void {
  if (tidied) {
    return;
  }
  tidied = true;
  try {
    const root = new Directory(Paths.document, ROOT);
    if (!root.exists) {
      return;
    }
    for (const entry of root.list()) {
      if (entry.name !== REMOTE_DATA_VERSION) {
        entry.delete();
      }
    }
  } catch {
    /* tidying is best effort */
  }
}

function savedCopy(path: string): File {
  return new File(Paths.document, ROOT, REMOTE_DATA_VERSION, path);
}

async function readSaved(file: File): Promise<unknown> {
  try {
    if (file.exists) {
      return JSON.parse(await file.text());
    }
  } catch {
    // A copy cut short (the app closed mid-write): fetch it again.
    try {
      file.delete();
    } catch {
      /* fetched again either way */
    }
  }
  return undefined;
}

async function save(file: File, text: string): Promise<void> {
  try {
    file.parentDirectory.create({ idempotent: true, intermediates: true });
    await file.write(text);
  } catch {
    /* not saved: it is fetched again next time */
  }
}

export const readRemoteJson: ReadJson = async (path) => {
  dropOldVersions();
  const file = savedCopy(path);
  const saved = await readSaved(file);
  if (saved !== undefined) {
    return saved;
  }
  // Up to ~490 KB: the longer download limit, so a slow link can finish.
  const { ok, status, text } = await downloadText(
    remoteUrl(DATA_BASE_URL, path)
  );
  if (!ok) {
    throw new Error(`Failed to load /data/${path}: ${status}`);
  }
  // Parsed before saving, so a broken reply is never kept.
  const data: unknown = JSON.parse(text);
  await save(file, text);
  return data;
};
