import type { ReadJson } from "@mindfulverse/core/data";
// Web build of the data reader, used only by the browser design preview
// (expo start --web). Metro serves each .mvdata asset at a URL, so fetch it.
import { Asset } from "expo-asset";

import { DATA_BASE_URL } from "../env";
import { downloadText } from "../fetchWithTimeout";
import { isRemotePath, remoteUrl } from "./remotePaths";

let manifest: Record<string, number> | undefined;

/** One data file, under the same limits as the phone's (remoteData.ts). */
async function readJsonAt(url: string, path: string): Promise<unknown> {
  const { ok, status, text } = await downloadText(url);
  if (!ok) {
    throw new Error(`Failed to load /data/${path}: ${status}`);
  }
  return JSON.parse(text);
}

export const readBundledJson: ReadJson = async (path) => {
  if (isRemotePath(path)) {
    return await readJsonAt(remoteUrl(DATA_BASE_URL, path), path);
  }
  manifest ??= require("../../assets/data/manifest.js") as Record<
    string,
    number
  >;
  const id = manifest[path];
  if (id === undefined) {
    throw new Error(`Failed to load /data/${path}: not bundled`);
  }
  return await readJsonAt(Asset.fromModule(id).uri, path);
};
