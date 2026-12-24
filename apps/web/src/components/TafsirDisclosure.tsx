// Collapsible commentary for a few verses, read on first open, in the chosen
// tafsir with its tabs: a theme session's step, or a circle's week. Long
// entries show their opening paragraphs verbatim with the rest one tap away.
// Phone: Sessions/TafsirDisclosure.tsx.
import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import {
  loadSurahAyahs,
  loadSurahSaadi,
  loadSurahTafsir,
  parseVerseKey,
} from "@mindfulverse/core/data";
import type { TafsirChoice } from "@mindfulverse/core/tafsirChoice";
import { SAADI_CREDIT, TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import { tafsirGroup, tafsirHeading } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, SaadiEntry } from "@mindfulverse/core/types";
import { useRef, useState } from "react";

import { StarMark } from "./Star";
import {
  CommentaryOffline,
  CommentaryParagraph,
  SaadiText,
  TafsirChoiceTabs,
  tafsirName,
  useTafsirChoice,
} from "./TafsirChoice";
import TafsirGroup from "./TafsirGroup";

import "../pages/tadabbur.css";

type TafsirEntry = {
  verseKey: string;
  /** The verses the commentary explains together, this one included. */
  group: Ayah[];
} & ({ text: string } | { saadi: SaadiEntry });
type TafsirStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; entries: TafsirEntry[] };

/** Show the opening of a long commentary entry, verbatim, with the rest one
 *  tap away. Truncation at a paragraph boundary — never mid-thought, and
 *  never rewritten. Keeps a session feeling guided rather than like homework. */
function TafsirExcerpt({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const paragraphs = commentaryParagraphs(text);

  // Take whole paragraphs until ~700 chars; always at least one.
  let excerptCount = 0;
  let chars = 0;
  for (const p of paragraphs) {
    excerptCount++;
    chars += p.length;
    if (chars > 700) {
      break;
    }
  }
  const isTruncated = excerptCount < paragraphs.length;
  const shown = expanded ? paragraphs : paragraphs.slice(0, excerptCount);

  return (
    <div>
      {shown.map((p, i) => (
        <CommentaryParagraph
          key={i}
          text={p}
          style={{ margin: i === 0 ? 0 : "0.8em 0 0" }}
        />
      ))}
      {isTruncated && !expanded && (
        <button
          type="button"
          className="commentary-open"
          style={{ marginTop: 10 }}
          onClick={() => setExpanded(true)}
        >
          Read the full commentary
        </button>
      )}
    </div>
  );
}

/** The step's commentary in the chosen tafsir, each passage once: two
 *  verses of one passage share an entry. */
async function loadEntries(
  verseKeys: string[],
  choice: TafsirChoice
): Promise<TafsirEntry[]> {
  const surahs = [...new Set(verseKeys.map((vk) => parseVerseKey(vk).surah))];
  const loader = choice === "saadi" ? loadSurahSaadi : loadSurahTafsir;
  const maps: Record<string, string | SaadiEntry>[] = await Promise.all(
    surahs.map((s) => loader(s))
  );
  const bySurah = new Map(surahs.map((s, i) => [s, maps[i]]));
  const whole = await Promise.all(surahs.map((s) => loadSurahAyahs(s)));
  const ayahsOf = new Map(surahs.map((s, i) => [s, whole[i]]));
  const entries: TafsirEntry[] = [];
  const shown = new Set<string>();
  for (const vk of verseKeys) {
    const { surah, ayah } = parseVerseKey(vk);
    const map = bySurah.get(surah) ?? {};
    // Integer keys come back in ascending order.
    const indexed = Object.keys(map).map(Number);
    const group = tafsirGroup(indexed, ayahsOf.get(surah) ?? [], ayah);
    const id = group[0]?.verseKey;
    const value = id ? map[String(group[0].ayah)] : undefined;
    if (!id || !value || shown.has(id)) {
      continue;
    }
    shown.add(id);
    entries.push(
      typeof value === "string"
        ? { group, text: value, verseKey: vk }
        : { group, saadi: value, verseKey: vk }
    );
  }
  return entries;
}

export default function TafsirDisclosure({
  verseKeys,
  surahNames,
}: {
  verseKeys: string[];
  surahNames: Map<number, string>;
}) {
  const [open, setOpen] = useState(false);
  const [choice, choose] = useTafsirChoice();
  const [status, setStatus] = useState<TafsirStatus>({ kind: "idle" });

  // Only the latest request may show: switching tafsir mid-load drops the
  // earlier one.
  const latest = useRef(0);

  async function load(which: TafsirChoice) {
    latest.current += 1;
    const mine = latest.current;
    setStatus({ kind: "loading" });
    let next: TafsirStatus;
    try {
      next = { entries: await loadEntries(verseKeys, which), kind: "ready" };
    } catch {
      next = { kind: "error" };
    }
    if (mine === latest.current) {
      setStatus(next);
    }
  }

  async function toggle() {
    const next = !open;
    setOpen(next);
    if (next && (status.kind === "idle" || status.kind === "error")) {
      await load(choice);
    }
  }

  async function pick(next: TafsirChoice) {
    choose(next);
    setStatus({ kind: "idle" });
    await load(next);
  }

  return (
    <div className="stack">
      <button
        type="button"
        className="commentary-open tad-word"
        onClick={toggle}
        aria-expanded={open}
      >
        {open ? "Hide the commentary" : "Read the commentary"}
      </button>
      {open && (
        <div className="tafsir stack">
          <TafsirChoiceTabs choice={choice} onChoose={(c) => void pick(c)} />
          {status.kind === "loading" && (
            <p className="muted">Fetching the commentary…</p>
          )}
          {status.kind === "error" && (
            <CommentaryOffline onRetry={() => void load(choice)} />
          )}
          {status.kind === "ready" && status.entries.length === 0 && (
            <p className="muted">There’s no commentary for these verses yet.</p>
          )}
          {status.kind === "ready" &&
            status.entries.map((e) => {
              const { surah, ayah } = parseVerseKey(e.verseKey);
              const surahName = surahNames.get(surah);
              return (
                <div key={e.verseKey} className="stack">
                  <div className="verse-head" style={{ marginBottom: 4 }}>
                    <StarMark n={ayah} />
                    <span className="eyebrow">
                      {surahName ? `${surahName}, ` : ""}
                      {tafsirHeading(e.group, tafsirName(choice))}
                    </span>
                    <span className="rule" />
                  </div>
                  {!e.group.every((a) => verseKeys.includes(a.verseKey)) && (
                    <TafsirGroup group={e.group} />
                  )}
                  {"saadi" in e ? (
                    <SaadiText entry={e.saadi} excerpt />
                  ) : (
                    <TafsirExcerpt text={e.text} />
                  )}
                </div>
              );
            })}
          {status.kind === "ready" && status.entries.length > 0 && (
            <p className="muted" style={{ fontSize: "0.8rem" }}>
              {choice === "saadi" ? SAADI_CREDIT : TAFSIR_CREDIT}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
