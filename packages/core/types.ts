import type { KhatmPlan } from "./khatm";

// The shapes of all bundled data. Change a shape here and in the data build together.

/** "surah:ayah", e.g. "2:255". */
export type VerseKey = string;

/** One ayah as shown in the reader. Served from /data/quran/{surah}.json */
export interface Ayah {
  surah: number;
  ayah: number;
  verseKey: VerseKey;
  arabic: string; // Uthmani script
  translation: string; // English (Talal Itani / ClearQuran, CC BY-NC-ND 4.0)
}

/** One Arabic word's English meaning, or [Arabic words spanned, ...meanings]
 *  for the few cells that do not pair one to one. */
export type WordCell = string | [number, ...string[]];

/** Word meanings per ayah. Served from /data/words/{surah}.json, keyed by
 *  ayah number (string). By Dr. Shehnaz Shaikh and Ms. Kausar Khatri, used
 *  with their permission and never edited. */
export type SurahWords = Record<string, WordCell[]>;

/** Al-Mukhtasar's short explanation per ayah. Served from
 *  /data/brief/{surah}.json, keyed by ayah number (string). A number points to
 *  the earlier ayah this one is explained together with. */
export type SurahBrief = Record<string, string | number>;

/** Verses the Qur'an gathers under one topic. Served from /data/topics.json.
 *  From the Quranic Arabic Corpus topic index (corpus.quran.com). */
export interface VerseTopic {
  name: string;
  verses: VerseKey[];
}

/** Index entry per surah. Served from /data/surahs.json (array of 114). */
export interface SurahMeta {
  number: number; // 1..114
  name: string; // transliterated English name, e.g. "Al-Baqarah"
  ayahCount: number;
}

/** Ibn Kathir (English) excerpt per ayah. Served from /data/tafsir/{surah}.json
 *  as a map keyed by ayah number (string). Text is cleaned, verbatim (no rewriting). */
export type SurahTafsir = Record<string, string>;

/** One run of as-Sa'di's words: a string is his own text, a one-item array
 *  is a quote: the Qur'an, a word from it, or the verse numbers a part
 *  explains ("{285 ـ 286}"). */
export type SaadiRun = string | [string];

/** As-Sa'di on a group of verses explained together: its paragraphs, each a
 *  list of runs, and at a surah's start the lines that introduce the surah
 *  ("وهي مكية"). */
export interface SaadiEntry {
  intro?: SaadiRun[][];
  text: SaadiRun[][];
}

/** As-Sa'di (Arabic) for one surah, served from /data/tafsir-saadi/{surah}.json
 *  and keyed by the verse that starts each group. Verbatim; built by
 *  scripts/saadi.mjs. */
export type SurahSaadi = Record<string, SaadiEntry>;

/** A surah's introduction (Maududi's Tafhim al-Qur'an). Served from /data/info/{n}.json. */
export interface SurahInfo {
  surah: number;
  name: string;
  text: string;
}

/** A theme → verse-range mapping from the ayah-themes dataset.
 *  Served from /data/themes.json (array). */
export interface Theme {
  id: number;
  theme: string;
  surah: number;
  ayahFrom: number;
  ayahTo: number;
}

/** One step in a tadabbur session. All content is verbatim-sourced EXCEPT
 *  `reflection`, which is the one hand-written prompt allowed per the plan. */
export interface SessionStep {
  verseKeys: VerseKey[]; // ayahs to display (arabic + translation + tafsir)
  reflection?: string; // OPTIONAL hand-written reflection prompt for this step
}

/** A curated tadabbur session. Served from /data/sessions.json (array of 20). */
export interface TadabburSession {
  id: string; // stable slug, e.g. "patience-in-hardship"
  title: string;
  theme: string; // human-readable theme label
  intro: string; // short hand-written framing shown before the ayahs
  steps: SessionStep[];
  journalPrompt: string; // hand-written prompt shown at the end
}

/** Emotion front-door option. The verses here are a NEUTRAL, self-evidently
 *  comforting curated set — never prescriptive pastoral advice. */
export interface EmotionEntry {
  id: string; // e.g. "anxious"
  label: string; // e.g. "Anxious"
  framing: string; // neutral header, e.g. "Verses on ease"
  verseKeys: VerseKey[]; // hand-vetted safe verses
}

/** Served from /data/emotions.json (array). */
export type EmotionMap = EmotionEntry[];

/** A saved journal entry (localStorage; synced when signed in). */
export interface JournalEntry {
  id: string;
  createdAt: number; // epoch ms
  prompt: string; // what the user was responding to
  body: string; // the user's writing
  context?: {
    kind:
      | "session"
      | "checkin"
      | "tadabbur"
      // Legacy: only old entries carry "free"; nothing writes it now.
      | "free"
      | "intention"
      | "followup"
      | "surah";
    ref?: string;
  };
}

/** Soft-delete marker so a deletion propagates instead of resurrecting. */
export interface JournalTombstone {
  id: string;
  deletedAt: number;
}

/** Local progress state persisted to localStorage and synced. */
export interface LocalProgress {
  visits: string[];
  sessionProgress: Record<string, { step: number; completedAt?: number }>;
  surahTadabbur: Record<string, { ayah: number; updatedAt: number }>;
  lastRead: { surah: number; ayah: number; at: number } | null;
  /** The Khatm plan, ended ones included so the end syncs. */
  khatm: KhatmPlan | null;
}

/** One juz or hizb: an inclusive verse-key range. */
export interface Division {
  n: number;
  first: string; // "2:142"
  last: string; // "2:252"
  /** Juz only: first three words of the first verse, verbatim. */
  opening?: string;
}

/** Mushaf divisions from QUL metadata (apps/web/public/data/divisions.json). */
export interface Divisions {
  juz: Division[]; // 30
  hizb: Division[]; // 60
  rub: string[]; // 240 quarter start keys
  sajda: { key: string; type: string }[]; // 15
}
