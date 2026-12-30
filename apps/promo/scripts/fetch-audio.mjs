// Downloads the promo videos' sound files from their original sources into
// public/audio. They are not kept in git: the reciters' recordings have no
// published licence for re-sharing, and Mixkit's licence covers use in a
// video, not handing out the file. See public/audio/CREDITS.md.
import { mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const AUDIO = join(import.meta.dirname, "..", "public", "audio");
const EVERYAYAH = "https://everyayah.com/data/Alafasy_128kbps/";
const TARTEEL = "https://audio-cdn.tarteel.ai/quran/minshawyMurattal/";

const ALAFASY = [
  "018032",
  "018034",
  "018035",
  "018039",
  "018042",
  "027017",
  "027018",
  "027019",
  "029041",
  "039071",
  "039072",
  "039073",
];
const MINSHAWI = [
  "028076",
  "028079",
  "028081",
  "028083",
  "016068",
  "016069",
  "016018",
];

const FILES = [
  ...ALAFASY.map((n) => ({
    file: `recitation/alafasy-${n}.mp3`,
    url: `${EVERYAYAH}${n}.mp3`,
  })),
  ...MINSHAWI.map((n) => ({
    file: `recitation/minshawi-${n}.mp3`,
    url: `${TARTEEL}${n}.mp3`,
  })),
  {
    file: "night-crickets-mixkit-1783.mp3",
    url: "https://assets.mixkit.co/active_storage/sfx/1783/1783-preview.mp3",
  },
];

const exists = async (path) => {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
};

for (const { file, url } of FILES) {
  const path = join(AUDIO, file);
  if (await exists(path)) {
    continue;
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not fetch ${url}: ${response.status}`);
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(await response.arrayBuffer()));
  console.log(`Saved ${file}`);
}
