// The choice between Ibn Kathir (English) and as-Sa'di (Arabic), and how
// as-Sa'di reads. Shared by Deeper look, surah Tadabbur and theme sessions,
// so every screen shows the same tabs, text and credit.
import { loadSaadiIndex } from "@mindfulverse/core/data";
import {
  getTafsirChoice,
  saveTafsirChoice,
} from "@mindfulverse/core/tafsirChoice";
import type { TafsirChoice } from "@mindfulverse/core/tafsirChoice";
import type { SaadiEntry, SaadiRun } from "@mindfulverse/core/types";
import { useEffect, useState } from "react";

const CHOICES: { key: TafsirChoice; label: string }[] = [
  { key: "ibn-kathir", label: "Ibn Kathir (English)" },
  { key: "saadi", label: "As-Sa’di (Arabic)" },
];

/** The scholar's name for headings: "As-Sa’di on 2:255". */
export function tafsirName(choice: TafsirChoice): string {
  return choice === "saadi" ? "As-Sa’di" : "Ibn Kathir";
}

/** The remembered choice, and a way to change it that remembers too. */
export function useTafsirChoice(): [
  TafsirChoice,
  (next: TafsirChoice) => void,
] {
  const [choice, setChoice] = useState<TafsirChoice>(getTafsirChoice);
  function choose(next: TafsirChoice) {
    setChoice(next);
    saveTafsirChoice(next);
  }
  return [choice, choose];
}

export function TafsirChoiceTabs({
  choice,
  onChoose,
}: {
  choice: TafsirChoice;
  onChoose: (next: TafsirChoice) => void;
}) {
  return (
    <div className="tafsir-choice" role="group" aria-label="Tafsir">
      {CHOICES.map((c) => (
        <button
          key={c.key}
          type="button"
          className="tafsir-choice-tab"
          aria-pressed={c.key === choice}
          onClick={() => onChoose(c.key)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}

/** Per surah, the verses that start an as-Sa'di group (~6KB), read only once
 *  `wanted`. undefined while it loads, null if it can't be read. */
export function useSaadiIndex(
  wanted: boolean
): Record<string, number[]> | null | undefined {
  const [index, setIndex] = useState<Record<string, number[]> | null>();
  useEffect(() => {
    if (!wanted || index !== undefined) {
      return;
    }
    let live = true;
    loadSaadiIndex()
      .then((i) => live && setIndex(i))
      .catch(() => live && setIndex(null));
    return () => {
      live = false;
    };
  }, [wanted, index]);
  return index;
}

// "{43 ـ 50}": the verses the next part explains, not a quote.
const VERSE_NUMBERS = /^\{[^\u0621-\u063F\u0641-\u064A]*\}$/u;

// A theme session shows the opening of a long text, like Ibn Kathir's there.
const EXCERPT_CHARS = 700;

const runText = (run: SaadiRun) => (typeof run === "string" ? run : run[0]);

function SaadiParagraph({ runs }: { runs: SaadiRun[] }) {
  return (
    <p>
      {runs.map((run, j) => {
        if (typeof run === "string") {
          return run;
        }
        const [text] = run;
        return (
          <span
            key={j}
            className={
              VERSE_NUMBERS.test(text) ? "tafsir-verses" : "tafsir-quote"
            }
          >
            {text}
          </span>
        );
      })}
    </p>
  );
}

/** As-Sa'di's own words, with the Qur'an he quotes set apart. At a surah's
 *  start, the lines that introduce it ("وهي مكية") come first, quieter.
 *  With `excerpt`, whole paragraphs up to about 700 letters, the rest one
 *  tap away; never cut mid-paragraph. */
export function SaadiText({
  entry,
  excerpt = false,
}: {
  entry: SaadiEntry;
  excerpt?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  let count = entry.text.length;
  if (excerpt) {
    count = 0;
    let chars = 0;
    for (const runs of entry.text) {
      count++;
      chars += runs.map(runText).join("").length;
      if (chars > EXCERPT_CHARS) {
        break;
      }
    }
  }
  const cut = count < entry.text.length && !expanded;
  const shown = cut ? entry.text.slice(0, count) : entry.text;
  return (
    <>
      <div className="tafsir-ar" lang="ar" dir="rtl">
        {entry.intro?.map((runs, i) => (
          <div key={`intro-${i}`} className="tafsir-ar-intro">
            <SaadiParagraph runs={runs} />
          </div>
        ))}
        {shown.map((runs, i) => (
          <SaadiParagraph key={i} runs={runs} />
        ))}
      </div>
      {cut && (
        <button
          type="button"
          className="commentary-open"
          onClick={() => setExpanded(true)}
        >
          Read the full commentary
        </button>
      )}
    </>
  );
}
