import { khatmInviteMessage } from "@mindfulverse/core/circleKhatm";
// Pure logic for the Circles screen and the circle link route (web:
// apps/web/src/pages/circles-view.ts). No React Native imports, so vitest
// runs it.
import {
  coveredPassages,
  currentPassage,
  nextPassage,
  portionLabel,
} from "@mindfulverse/core/circlePortion";
import type { Passage } from "@mindfulverse/core/circlePortion";
import {
  circlePath,
  finishedSurahs,
  isKhatmCircle,
  MAX_JOINED_CIRCLES,
  NOT_A_CIRCLE_LINK,
  parseCircleLink,
} from "@mindfulverse/core/circles";
import type {
  Circle,
  CircleHistoryEntry,
  CircleResult,
  SurahCircle,
} from "@mindfulverse/core/circles";
import { SITE_ORIGIN } from "@mindfulverse/core/shareText";
import { passageLine } from "@mindfulverse/core/surahReflection";
import type { SurahMeta } from "@mindfulverse/core/types";

import { partRows } from "../Khatm/khatmModel";

export const PRIVACY_LINE = "Your reflections stay private.";
/** For someone signed out, before "Sign in to start one". */
export const CIRCLES_INTRO = "Read a surah with friends, a portion a week.";
/** Where "Next week's verses" was, once the surah's last passage is reached. */
export const FINISHED_SURAH = "You’ve finished the surah.";
export const SIGNED_OUT_LINE =
  "Sign in to start one. Joining needs no account.";

/** Shown when "Show on Home" or "Start circle" would make a fourth. */
export const FULL_NOTE = `You can be in up to ${MAX_JOINED_CIRCLES} circles. Leave one to add this one.`;
/** Shown by an invite link when the device is already in three others. */
export const INVITE_FULL_NOTE = `You’re already in ${MAX_JOINED_CIRCLES} circles. Leave one on the Circles page, then open this link again.`;
export const CREATED_LINE =
  "Your circle is ready. Share the link or the QR code below.";
export const PORTION_ERROR = "Choose this week’s verses again for this surah.";
export const WHOLE_SURAH = "The whole surah";

const PORTION = /^(\d{1,3})(?:-(\d{1,3}))?$/u;
const LONGEST_SURAH = 286;

type PortionOf = Pick<SurahCircle, "verse"> & { verseEnd?: number | null };

const labelOf = (c: PortionOf) =>
  portionLabel({ surah: 0, verse: c.verse, verseEnd: c.verseEnd ?? null });

export function inviteUrl(code: string): string {
  return `${SITE_ORIGIN}${circlePath(code)}`;
}

export function surahLabel(
  surah: number,
  surahs: Map<number, SurahMeta>
): string {
  return surahs.get(surah)?.name ?? `Surah ${surah}`;
}

/** "Al-Kahf", "Al-Kahf, verse 10" or "Al-Kahf, verses 7 to 12". */
export function circleSummary(
  circle: Pick<SurahCircle, "surah"> & PortionOf,
  surahs: Map<number, SurahMeta>
): string {
  const name = surahLabel(circle.surah, surahs);
  const label = labelOf(circle);
  return label === null ? name : `${name}, ${label}`;
}

/** The message that goes into the share sheet, link last so chat apps
 *  preview it. */
export function inviteMessage(
  circle: Circle,
  surahs: Map<number, SurahMeta>
): string {
  if (isKhatmCircle(circle)) {
    return khatmInviteMessage(circle.name, inviteUrl(circle.code));
  }
  const name = surahLabel(circle.surah, surahs);
  const label = labelOf(circle);
  const focus = label === null ? "" : `, ${label},`;
  return `Read ${name}${focus} with “${circle.name}” on MindfulVerse.\n${inviteUrl(circle.code)}`;
}

export function qrLabel(name: string): string {
  return `QR code to join ${name}`;
}

export function qrCaption(name: string): string {
  return `Scan with a phone camera to join ${name}.`;
}

/** The owner's delete confirm. */
export function deleteLine(name: string): string {
  return `Delete ${name}? Members keep their reflections.`;
}

export interface CircleEntry {
  circle: Circle;
  owned: boolean;
  joined: boolean;
  /** The circle Home leads with: the first one this device joined. */
  onHome: boolean;
}

/** Each circle once: the ones this device joined first (Home's first), then
 *  the rest the person started. A joined circle they own uses the owner's
 *  fresh copy. */
export function circleEntries(
  joined: Circle[],
  owned: Circle[]
): CircleEntry[] {
  const byCode = new Map(owned.map((c) => [c.code, c]));
  const joinedCodes = new Set(joined.map((c) => c.code));
  const entries: CircleEntry[] = joined.map((c, i) => ({
    circle: byCode.get(c.code) ?? c,
    joined: true,
    onHome: i === 0,
    owned: byCode.has(c.code),
  }));
  for (const c of owned) {
    if (!joinedCodes.has(c.code)) {
      entries.push({ circle: c, joined: false, onHome: false, owned: true });
    }
  }
  return entries;
}

export interface PassagePlace {
  /** The passage the circle has reached, counted from 1. */
  number: number;
  total: number;
}

type Portion = Pick<SurahCircle, "surah" | "verse" | "verseEnd">;

/** Where the circle is among the surah's passages. Null for a whole-surah
 *  circle, or when the surah's passages aren't known or there is only one. */
export function passagePlace(
  passages: Passage[],
  circle: Portion,
  ayahCount: number | undefined
): PassagePlace | null {
  const reached = circle.verseEnd ?? circle.verse;
  if (reached === null || ayahCount === undefined) {
    return null;
  }
  const all = coveredPassages(passages, ayahCount);
  const at =
    currentPassage(all, circle) ??
    all.findLast((p) => p.from <= reached && p.to >= reached);
  return at && all.length > 1
    ? { number: all.indexOf(at) + 1, total: all.length }
    : null;
}

/** Above this many passages, only the row around the current one is shown. */
const MAX_STARS = 30;

export function passageRows(
  { number, total }: PassagePlace,
  perRow: number
): number[][] {
  const rows = partRows(total, perRow);
  return total > MAX_STARS
    ? rows.slice(Math.floor((number - 1) / perRow)).slice(0, 1)
    : rows;
}

/** The first circle with a next week to move to: its button is the page's
 *  main one, the others are plain words. */
export function leadCircle(
  entries: CircleEntry[],
  passages: Map<number, Passage[]>,
  surahs: Map<number, SurahMeta>
): string | null {
  const lead = entries.find(
    ({ circle, owned }) =>
      owned &&
      !isKhatmCircle(circle) &&
      nextPassage(
        passages.get(circle.surah) ?? [],
        circle,
        surahs.get(circle.surah)?.ayahCount
      )
  );
  return lead?.circle.code ?? null;
}

export type StartView = "none" | "signed-out" | "form" | "button";

/** What sits below the cards: nothing while the account or the person's own
 *  circles load, a sign-in prompt, the start form (open, or straight away
 *  when there are no circles), or the button that opens it. */
export function startView({
  accountLoading,
  signedIn,
  ownedLoaded,
  formOpen,
  count,
}: {
  accountLoading: boolean;
  signedIn: boolean;
  ownedLoaded: boolean;
  formOpen: boolean;
  count: number;
}): StartView {
  if (accountLoading) {
    return "none";
  }
  if (!signedIn) {
    return "signed-out";
  }
  if (formOpen) {
    return "form";
  }
  if (!ownedLoaded) {
    return "none";
  }
  return count === 0 ? "form" : "button";
}

// ---- This week's portion ----

/** "" for the whole surah, "7" for a focus verse, "7-12" for a range. */
export function portionValue(p: PortionOf): string {
  if (p.verse === null) {
    return "";
  }
  const end = p.verseEnd ?? null;
  return end === null || end === p.verse
    ? String(p.verse)
    : `${p.verse}-${end}`;
}

/** The value a passage is picked with. */
export function passageValue(p: Passage): string {
  return portionValue({ verse: p.from, verseEnd: p.to });
}

export interface PortionChoice {
  value: string;
  label: string;
}

/** "Verses 7 to 12" or "Verse 7", for a portion that isn't a passage. */
function ownPortionLabel(value: string): string {
  return value.includes("-")
    ? `Verses ${value.replace("-", " to ")}`
    : `Verse ${value}`;
}

/** The "This week" choices: the whole surah, the current portion when it
 *  isn't one of the passages (so editing never drops it silently), then each
 *  passage. */
export function portionChoices(
  passages: Passage[],
  current: string
): PortionChoice[] {
  const choices: PortionChoice[] = [{ label: WHOLE_SURAH, value: "" }];
  const keepsOwn =
    current !== "" && !passages.some((p) => passageValue(p) === current);
  if (keepsOwn) {
    choices.push({ label: ownPortionLabel(current), value: current });
  }
  for (const p of passages) {
    choices.push({ label: passageLine(p), value: passageValue(p) });
  }
  return choices;
}

/** The label for a chosen value, falling back to the value's own label. */
export function portionChoiceLabel(passages: Passage[], value: string): string {
  return (
    portionChoices(passages, value).find((c) => c.value === value)?.label ??
    WHOLE_SURAH
  );
}

export type PortionCheck =
  | { ok: true; verse: number | null; verseEnd: number | null }
  | { ok: false; message: string };

/** The chosen portion, checked against the surah's verse count (the longest
 *  surah before the list has loaded). */
export function checkPortion(
  raw: string,
  ayahCount: number | undefined
): PortionCheck {
  const text = raw.trim();
  if (text === "") {
    return { ok: true, verse: null, verseEnd: null };
  }
  const match = PORTION.exec(text);
  const verse = Number(match?.[1]);
  const end = match?.[2] === undefined ? null : Number(match[2]);
  const max = ayahCount ?? LONGEST_SURAH;
  const outside = (n: number) => n < 1 || n > max;
  if (
    !match ||
    outside(verse) ||
    (end !== null && (outside(end) || end < verse))
  ) {
    return { message: PORTION_ERROR, ok: false };
  }
  return { ok: true, verse, verseEnd: end === verse ? null : end };
}

/** "Read together: Al-Fatihah, Al-'Asr", leaving out the surah being read
 *  now. Null when nothing else has been finished. */
export function readTogetherLine(
  history: CircleHistoryEntry[],
  currentSurah: number,
  surahs: Map<number, SurahMeta>
): string | null {
  const done = finishedSurahs(history).filter((n) => n !== currentSurah);
  if (done.length === 0) {
    return null;
  }
  return `Read together: ${done.map((n) => surahLabel(n, surahs)).join(", ")}`;
}

/** A focus verse the surah actually has, or null. Guards a cached circle
 *  whose verse no longer fits. */
export function fittingVerse(
  verse: number | null,
  ayahCount: number | undefined
): number | null {
  if (verse === null) {
    return null;
  }
  return ayahCount === undefined || verse <= ayahCount ? verse : null;
}

export type LinkTarget =
  | { kind: "tadabbur"; surah: number; verse: number | null }
  | { kind: "khatm"; code: string }
  | { kind: "home" }
  | { kind: "full"; message: string }
  | { kind: "failed"; message: string; retry: boolean };

export interface LinkDeps {
  fetch: (code: string) => Promise<CircleResult<Circle>>;
  join: (circle: Circle) => boolean;
  /** True when joining this circle needs another to be left first. */
  full: (code: string) => boolean;
  setSurah: (surah: number) => unknown;
}

/** Where a /circle/<x> link leads. A named circle is fetched and joined,
 *  unless the device is already in three others; an old numeric link only
 *  opens that surah and never takes you out of a circle; anything else is
 *  not a circle link. */
export async function resolveCircleLink(
  raw: unknown,
  deps: LinkDeps
): Promise<LinkTarget> {
  const link = parseCircleLink(raw);
  if (!link) {
    return { kind: "failed", message: NOT_A_CIRCLE_LINK, retry: false };
  }
  if (link.kind === "surah") {
    deps.setSurah(link.surah);
    return { kind: "tadabbur", surah: link.surah, verse: null };
  }
  const result = await deps.fetch(link.code);
  if (!result.ok) {
    return {
      kind: "failed",
      message: result.error.message,
      retry: result.error.kind !== "not-found",
    };
  }
  if (deps.full(result.value.code)) {
    return { kind: "full", message: INVITE_FULL_NOTE };
  }
  if (!deps.join(result.value)) {
    return { kind: "home" };
  }
  if (isKhatmCircle(result.value)) {
    return { code: result.value.code, kind: "khatm" };
  }
  return {
    kind: "tadabbur",
    surah: result.value.surah,
    verse: result.value.verse,
  };
}
