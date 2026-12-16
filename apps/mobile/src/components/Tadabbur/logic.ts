// Pure tadabbur logic, ported from web's pages/SurahTadabbur.tsx. No
// react-native imports, so vitest runs it.
import {
  hasReflection,
  PROMPTS,
  reflectionBody,
} from "@mindfulverse/core/reflectionPrompts";
import type { ReflectionDraft } from "@mindfulverse/core/reflectionPrompts";
import { tafsirOpenLabel } from "@mindfulverse/core/tafsirGroup";
import type { Ayah } from "@mindfulverse/core/types";

/** Ibn Kathir comments on passages: a run of ayahs stores its commentary under
 *  the first ayah of the group. Find the entry covering this ayah.
 *  `indexed` is ascending (tafsir-index.json). */
export function coveringFromIndex(
  indexed: readonly number[],
  ayah: number
): number | null {
  let best: number | null = null;
  for (const n of indexed) {
    if (n <= ayah) {
      best = n;
    } else {
      break;
    }
  }
  return best;
}

/** The journal entry a draft becomes (same prompt/body/context as web), or
 *  null when there is nothing to save. */
export function composeReflection(
  verseKey: string,
  d: ReflectionDraft
): {
  prompt: string;
  body: string;
  context: { kind: "tadabbur"; ref: string };
} | null {
  if (!hasReflection(d)) {
    return null;
  }
  return {
    body: reflectionBody(d),
    context: { kind: "tadabbur", ref: verseKey },
    prompt: `Tadabbur on ${verseKey}`,
  };
}

/** `?v=n` → the phase (0-based verse index) to start at, or null when the
 *  param is absent or out of range (web: `Number.isInteger(v) && 1 <= v <= count`). */
export function deepLinkPhase(
  v: string | string[] | undefined,
  count: number
): number | null {
  const raw = Array.isArray(v) ? v[0] : v;
  if (raw === undefined || raw === "") {
    return null;
  }
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= count ? n - 1 : null;
}

/** The saved resume point, if it falls inside this surah. */
export function resumeAyahFor(
  saved: { ayah: number } | undefined,
  count: number
): number | null {
  return saved !== null &&
    saved !== undefined &&
    saved.ayah >= 1 &&
    saved.ayah <= count
    ? saved.ayah
    : null;
}

export function parseSurahParam(
  s: string | string[] | undefined
): number | null {
  const raw = Array.isArray(s) ? s[0] : s;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 114 ? n : null;
}

export function verseCount(count: number): string {
  return `${count} ${count === 1 ? "verse" : "verses"}`;
}

/** The commentary toggle's label (web's VerseCommentary). */
export function commentaryToggleLabel(
  open: boolean,
  group: readonly Ayah[]
): string {
  return open ? "Hide the commentary" : tafsirOpenLabel(group);
}

/** The four questions (web's SurahTadabbur), asked one at a time. Copy and
 *  the feelings list live in core so web and Android match. */
export const QUESTIONS = Object.freeze([
  { key: "feeling", label: PROMPTS.feeling },
  { key: "reminder", label: PROMPTS.reminder },
  { key: "takeaway", label: PROMPTS.takeaway },
  { key: "research", label: PROMPTS.research },
] as const);

/** Accessible label for the step diamonds. */
export function questionStepLabel(step: number): string {
  return `Question ${step + 1} of ${QUESTIONS.length}`;
}
