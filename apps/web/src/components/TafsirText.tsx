import { TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import {
  tafsirHeading,
  tafsirReadingLine,
} from "@mindfulverse/core/tafsirGroup";
import type { Ayah } from "@mindfulverse/core/types";

import type { Tafsir } from "./Commentary";
import { BASMALAH, VerseRun } from "./ReadingText";
import TafsirExcerpt from "./TafsirExcerpt";

const OPENING_CHARS = 1400;

/** The Tafsir view: verses in the groups Ibn Kathir explains them in, each
 *  group followed by his words on it. */
export default function TafsirText({
  groups,
  surahNames,
  tafsir,
  activeKey,
  reciting = null,
  onSelect,
}: {
  groups: Ayah[][];
  /** Given on juz pages, to name each surah section. */
  surahNames?: Map<number, string>;
  tafsir: Tafsir;
  activeKey: string | null;
  reciting?: { verseKey: string; words: readonly number[] } | null;
  onSelect: (a: Ayah) => void;
}) {
  const surahs = [...new Set(groups.map((g) => g[0].surah))];
  const failed = surahs.filter((s) => tafsir.failedFor(s));

  if (groups.length === 0) {
    return <p className="muted">The commentary isn’t available right now.</p>;
  }
  if (!surahs.every((s) => tafsir.settled(s))) {
    return (
      <p className="muted" role="status">
        Opening the tafsir…
      </p>
    );
  }
  return (
    <div className="tafsir-view">
      {failed.length > 0 && (
        <div className="notice-wash">
          <p>
            The commentary couldn’t be loaded. Check your connection and try
            again.
          </p>
          <button
            type="button"
            className="commentary-open"
            onClick={() => {
              for (const s of failed) {
                tafsir.request(s);
              }
            }}
          >
            Try again
          </button>
        </div>
      )}
      {groups.map((group, i) => {
        const [first] = group;
        const startsSurah = groups[i - 1]?.[0].surah !== first.surah;
        const text = tafsir.textFor(first, first.ayah);
        return (
          <section key={first.verseKey} className="tafsir-part">
            {surahNames && startsSurah && (
              <h2 className="reading-surah-name">
                {surahNames.get(first.surah) ?? `Surah ${first.surah}`}
              </h2>
            )}
            <h3 className="tafsir-line">
              {tafsirReadingLine(group) ?? tafsirHeading(group)}
            </h3>
            {first.ayah === 1 && first.surah !== 1 && first.surah !== 9 && (
              <p className="reading-basmalah" lang="ar" dir="rtl">
                {BASMALAH}
              </p>
            )}
            <VerseRun
              ayahs={group}
              activeKey={activeKey}
              reciting={reciting}
              onSelect={onSelect}
            />
            {text && (
              <div className="tafsir">
                <TafsirExcerpt
                  text={text}
                  limit={OPENING_CHARS}
                  moreLabel={`Read the full commentary, ${tafsirHeading(group)}`}
                />
              </div>
            )}
          </section>
        );
      })}
      <p className="muted tafsir-credit">{TAFSIR_CREDIT}</p>
    </div>
  );
}
