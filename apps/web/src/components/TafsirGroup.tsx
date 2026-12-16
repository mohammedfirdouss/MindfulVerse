import { loadSurahAyahs } from "@mindfulverse/core/data";
import { toArabicDigits } from "@mindfulverse/core/divisions";
import { tafsirGroup, tafsirReadingLine } from "@mindfulverse/core/tafsirGroup";
import type { Ayah } from "@mindfulverse/core/types";
import { Fragment, useEffect, useState } from "react";

/** The verses explained together with this one. Just the verse itself until
 *  its surah is read, or if it can't be. */
export function useTafsirGroup(ayah: Ayah, indexed: readonly number[]): Ayah[] {
  const [surah, setSurah] = useState<Ayah[]>([]);

  useEffect(() => {
    let live = true;
    setSurah([]);
    const load = async () => {
      try {
        const all = await loadSurahAyahs(ayah.surah);
        if (live) {
          setSurah(all);
        }
      } catch {
        /* the commentary still reads on its own */
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [ayah.surah]);

  return surah.length === 0 ? [ayah] : tafsirGroup(indexed, surah, ayah.ayah);
}

/** Above a text that covers several verses: how many, and the verses. */
export default function TafsirGroup({ group }: { group: Ayah[] }) {
  const line = tafsirReadingLine(group);
  if (!line) {
    return null;
  }
  return (
    <section className="tafsir-group" aria-label="Verses explained together">
      <p className="tafsir-line">{line}</p>
      <p className="reading-text" lang="ar" dir="rtl">
        {group.map((a) => (
          <Fragment key={a.verseKey}>
            {a.arabic}
            {"\u00A0"}
            <span className="ayah-end">{toArabicDigits(a.ayah)}</span>{" "}
          </Fragment>
        ))}
      </p>
    </section>
  );
}
