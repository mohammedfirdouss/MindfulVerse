import type { ReadJson } from "@mindfulverse/core/data";
// Web build of the data reader, used only by the browser design preview
// (expo start --web). Metro serves each .mvdata asset at a URL, so fetch it.
import { Asset } from "expo-asset";

import { DATA_BASE_URL } from "../env";
import { isRemotePath, remoteUrl } from "./remotePaths";

let manifest: Record<string, number> | undefined;

export const readBundledJson: ReadJson = async (path) => {
  if (isRemotePath(path)) {
    const remote = await fetch(remoteUrl(DATA_BASE_URL, path));
    if (!remote.ok) {
      throw new Error(`Failed to load /data/${path}: ${remote.status}`);
    }
    return remote.json();
  }
  manifest ??= require("../../assets/data/manifest.js") as Record<
    string,
    number
  >;
  const id = manifest[path];
  if (id === undefined) {
    throw new Error(`Failed to load /data/${path}: not bundled`);
  }
  const res = await fetch(Asset.fromModule(id).uri);
  if (!res.ok) {
    throw new Error(`Failed to load /data/${path}: ${res.status}`);
  }
  return res.json();
};
