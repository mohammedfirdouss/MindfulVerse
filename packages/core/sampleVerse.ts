import {
  TRANSLATION_CREDIT,
  TRANSLATION_LICENSE,
  TRANSLATION_SOURCE_URL,
} from "./translation";

// A real verse from the app data, shown on the developers page. Keep it
// identical to apps/web/public/data/quran/94.json (sampleVerse.test.ts checks).

export const SAMPLE_ARABIC = "إِنَّ مَعَ ٱلۡعُسۡرِ يُسۡرٗا";

export const SAMPLE_TRANSLATION = "With hardship comes ease";

export const SAMPLE_REFERENCE = "Ash-Sharh 94:6";

/** The API's whole reply for this verse, in Lagos on 16 January 2027 with no
 *  X-Seed. functions/daily-verse.test.ts checks it against the real handler. */
export const SAMPLE_RESPONSE = {
  arabic: SAMPLE_ARABIC,
  ayah: 6,
  date: "2027-01-16",
  license: TRANSLATION_LICENSE,
  reflectUrl: "https://mindfulverse.app/tadabbur/94?v=6",
  source: TRANSLATION_SOURCE_URL,
  surah: 94,
  surahName: "Ash-Sharh",
  translation: SAMPLE_TRANSLATION,
  translationCredit: TRANSLATION_CREDIT,
  validUntil: "2027-01-16T23:00:00.000Z",
  verseKey: "94:6",
};
