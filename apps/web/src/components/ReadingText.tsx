import { toArabicDigits, verseId } from "@mindfulverse/core/divisions";
import type { Ayah } from "@mindfulverse/core/types";
import { Fragment } from "react";

import RecitedArabic from "./RecitedArabic";

/** Every surah except Al-Fatihah (where it is ayah 1) and At-Tawbah opens
 *  with the basmalah in the mushaf. */
export const BASMALAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

/** A run of verses as one flowing passage, each closed by its numbered mark.
 *  Tapping a verse selects it. */
export function VerseRun({
  ayahs,
  activeKey,
  reciting = null,
  onSelect,
}: {
  ayahs: Ayah[];
  activeKey: string | null;
  /** The verse being recited and its words being read. */
  reciting?: { verseKey: string; words: readonly number[] } | null;
  onSelect: (a: Ayah) => void;
}) {
  return (
    <p className="reading-text" lang="ar" dir="rtl">
      {ayahs.map((a) => (
        <Fragment key={a.verseKey}>
          <span
            id={verseId(a.surah, a.ayah)}
            className={
              a.verseKey === reciting?.verseKey
                ? "rv reciting"
                : a.verseKey === activeKey
                  ? "rv active"
                  : "rv"
            }
            role="button"
            tabIndex={0}
            onClick={() => onSelect(a)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect(a);
              }
            }}
          >
            {a.verseKey === reciting?.verseKey ? (
              <RecitedArabic arabic={a.arabic} words={reciting.words} />
            ) : (
              a.arabic
            )}{" "}
            <span className="ayah-end">{toArabicDigits(a.ayah)}</span>
          </span>{" "}
        </Fragment>
      ))}
    </p>
  );
}

/** Flowing, mushaf-style Arabic: verses run on as one justified passage, each
 *  closed by its numbered end-of-ayah mark. Tapping a verse selects it. */
export default function ReadingText({
  ayahs,
  surahNames,
  headings,
  activeKey,
  reciting = null,
  onSelect,
}: {
  ayahs: Ayah[];
  surahNames?: Map<number, string>;
  /** Name each surah section (juz pages); the surah page has its own title. */
  headings: boolean;
  activeKey: string | null;
  /** The verse being recited and its words being read. */
  reciting?: { verseKey: string; words: readonly number[] } | null;
  onSelect: (a: Ayah) => void;
}) {
  const groups: { surah: number; ayahs: Ayah[] }[] = [];
  for (const a of ayahs) {
    const g = groups.at(-1);
    if (g && g.surah === a.surah) {
      g.ayahs.push(a);
    } else {
      groups.push({ ayahs: [a], surah: a.surah });
    }
  }

  return (
    <div className="reading">
      {groups.map((g) => {
        const from = g.ayahs[0].ayah;
        return (
          <section key={g.surah} className="reading-surah">
            {headings && (
              <h2 className="reading-surah-name">
                {surahNames?.get(g.surah) ?? `Surah ${g.surah}`}
                {from > 1 && <span className="muted">, from verse {from}</span>}
              </h2>
            )}
            {from === 1 && g.surah !== 1 && g.surah !== 9 && (
              <p className="reading-basmalah" lang="ar" dir="rtl">
                {BASMALAH}
              </p>
            )}
            <VerseRun
              ayahs={g.ayahs}
              activeKey={activeKey}
              reciting={reciting}
              onSelect={onSelect}
            />
          </section>
        );
      })}
    </div>
  );
}
