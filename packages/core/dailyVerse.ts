// The verse of the day — shared by Home and the daily check-in so the whole
// app agrees on one verse per day. Deterministic per person: stable across
// reloads, rotates at local midnight, and offset by the person's account id
// (or, signed out, a random id kept on this device) so two people rarely get
// the same verse on the same day.
//
// CURATION RULE (theological safety): every verse here is individually vetted
// against the bundled translation to be self-evidently comforting or uplifting
// WHEN STANDING ALONE — no warning tails, no battle/ruling context. The pool
// spans ease, mercy, nearness, patience, dua, remembrance, provision, creation,
// and gratitude. Permanently excluded despite fame: 65:2, 40:60, 14:7, 8:46,
// 2:155 (alone), 3:173, 24:26, 9:129 (alone), 7:156, 21:87 (alone), 3:186.
//
// Each day steps a fixed stride through the pool (see verseKeyFor) so
// consecutive days land in different parts of it (the pool contains near-twins
// like 94:5/94:6 — walked in order they would read as "the verse never
// changed").
//
// Mirrored in functions/send-reminders.ts (push reminders) — keep the two in sync.

export const DAILY_VERSES: string[] = [
  "94:5",
  "94:6",
  "94:1",
  "94:2",
  "94:3",
  "94:4",
  "94:7",
  "94:8",
  "93:1",
  "93:2",
  "93:3",
  "93:4",
  "93:5",
  "93:7",
  "93:11",
  "3:139",
  "39:53",
  "12:87",
  "10:57",
  "10:58",
  "10:62",
  "10:64",
  "16:96",
  "16:97",
  "2:25",
  "18:107",
  "19:96",
  "85:11",
  "39:17",
  "39:18",
  "41:30",
  "41:31",
  "46:13",
  "2:268",
  "11:115",
  "25:75",
  "76:12",
  "13:28",
  "2:186",
  "50:16",
  "20:46",
  "33:3",
  "9:51",
  "26:62",
  "3:174",
  "8:2",
  "2:255",
  "24:35",
  "2:286",
  "42:25",
  "11:90",
  "85:14",
  "57:28",
  "3:31",
  "6:54",
  "4:110",
  "23:118",
  "21:83",
  "28:16",
  "110:3",
  "3:159",
  "39:66",
  "29:69",
  "2:45",
  "2:153",
  "2:156",
  "2:157",
  "3:200",
  "103:3",
  "90:17",
  "41:35",
  "32:24",
  "16:127",
  "16:128",
  "40:55",
  "50:39",
  "31:22",
  "73:8",
  "2:201",
  "3:8",
  "25:74",
  "14:40",
  "17:80",
  "20:25",
  "20:26",
  "28:24",
  "112:1",
  "112:2",
  "112:3",
  "112:4",
  "113:1",
  "114:1",
  "33:41",
  "33:42",
  "33:43",
  "7:205",
  "76:25",
  "3:191",
  "29:60",
  "11:6",
  "17:30",
  "34:39",
  "42:19",
  "51:58",
  "67:15",
  "39:52",
  "28:73",
  "16:53",
  "55:13",
  "30:21",
  "30:22",
  "16:65",
  "16:66",
  "16:68",
  "16:69",
  "36:33",
  "36:34",
  "36:36",
  "55:5",
  "55:6",
  "55:10",
  "67:19",
  "88:17",
  "88:18",
  "88:19",
  "88:20",
  "51:47",
  "51:49",
  "78:6",
  "78:7",
  "78:8",
  "78:9",
  "78:10",
  "78:11",
  "2:152",
  "16:18",
  "27:19",
  "108:1",
  "108:2",
];

const MS_PER_DAY = 86_400_000;

/** Days since epoch of the reader's local calendar date. Counts dates, not
 *  local midnights, so a DST change never repeats or skips a day.
 *  functions/send-reminders.ts localDayIndexInZone must give the same number. */
export function localDayIndex(now: Date = new Date()): number {
  return (
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / MS_PER_DAY
  );
}

/** Where this person's walk through the pool starts: FNV-1a of their seed. */
export function verseOffset(seed: string): number {
  let h = 0x81_1c_9d_c5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01_00_01_93) >>> 0;
  }
  return h % DAILY_VERSES.length;
}

/** The verse for a day index and a person.
 *
 *  Stride walk: the pool length (139) is prime, so stepping by 53 each day
 *  visits every verse exactly once per 139-day cycle — zero repeats, and
 *  consecutive days land ~53 positions apart (different categories), unlike
 *  a raw hash which can serve the same verse twice in one week. The person's
 *  offset shifts where that walk starts. */
export function verseKeyFor(dayIndex: number, seed: string): string {
  const n = DAILY_VERSES.length;
  const index = (((dayIndex * 53 + verseOffset(seed)) % n) + n) % n;
  // Only a broken date can miss the pool; it gets the pool's first verse.
  return DAILY_VERSES[index] ?? "94:5";
}

const DEVICE_SEED_KEY = "mindfulverse.verseSeed.v1";

/** A random id for this device, so signed-out visitors differ too. */
function deviceSeed(): string {
  try {
    let seed = localStorage.getItem(DEVICE_SEED_KEY);
    if (!seed) {
      seed = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(DEVICE_SEED_KEY, seed);
    }
    return seed;
  } catch {
    return "device";
  }
}

/** Today's verse key ("surah:ayah") for the signed-in account, or for this
 *  device when signed out. Pass the account id so the push reminder
 *  (functions/send-reminders.ts, seeded by user_id) names the same verse.
 *  Async to keep a stable API for callers. */
export async function todayVerseKey(
  accountId?: string | null
): Promise<string> {
  return verseKeyFor(localDayIndex(), accountId || deviceSeed());
}

/** Hands today's verse key to onKey now, and again each time the app comes
 *  back to the front (onResume calls refresh), so a screen left open past
 *  midnight moves on to the new day's verse. onResume subscribes refresh and
 *  returns its unsubscribe. Returns a function that stops watching. */
export function watchTodayVerseKey(
  accountId: string | null | undefined,
  onKey: (key: string) => void,
  onResume: (refresh: () => void) => () => void
): () => void {
  let alive = true;
  const refresh = () => {
    // oxlint-disable-next-line promise/catch-or-return -- todayVerseKey is pure hashing and cannot reject
    todayVerseKey(accountId).then((key) => alive && onKey(key));
  };
  refresh();
  const unsubscribe = onResume(refresh);
  return () => {
    alive = false;
    unsubscribe();
  };
}

const SHORT_VERSE = 60;
const MEDIUM_VERSE = 150;

/** How much larger Home shows today's verse: short verses are set large, and
 *  long ones keep the normal size so the card stays a sensible height. */
export function todayVerseScale(arabic: string): number {
  if (arabic.length <= SHORT_VERSE) {
    return 1.5;
  }
  return arabic.length <= MEDIUM_VERSE ? 1.25 : 1;
}
