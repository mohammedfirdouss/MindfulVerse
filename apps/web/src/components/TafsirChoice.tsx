// The choice between Ibn Kathir (English) and as-Sa'di (Arabic), and how
// as-Sa'di reads. Shared by Deeper look, surah Tadabbur and theme sessions,
// so every screen shows the same tabs, text and credit.
import { isArabicParagraph } from "@mindfulverse/core/commentaryText";
import { loadSaadiIndex } from "@mindfulverse/core/data";
import { quoteParts } from "@mindfulverse/core/saadiRuns";
import {
  getTafsirChoice,
  saveTafsirChoice,
} from "@mindfulverse/core/tafsirChoice";
import type { TafsirChoice } from "@mindfulverse/core/tafsirChoice";
import { COMMENTARY_OFFLINE } from "@mindfulverse/core/tafsirGroup";
import type { SaadiEntry, SaadiRun } from "@mindfulverse/core/types";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";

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
 *  `wanted`. `index` is undefined while it loads, null if it can't be read;
 *  `retry` reads it again after that. */
export function useSaadiIndex(wanted: boolean): {
  index: Record<string, number[]> | null | undefined;
  retry: () => void;
} {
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
  return { index, retry: () => setIndex(undefined) };
}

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
        return quoteParts(run[0]).map((part, k) => (
          <span
            key={`${j}-${k}`}
            className={part.verses ? "tafsir-verses" : "tafsir-quote"}
          >
            {part.text}
          </span>
        ));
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

/** A tafsir file that can't be read: the same words and a way to try again
 *  in Deeper look, Tadabbur and sessions. */
export function CommentaryOffline({ onRetry }: { onRetry: () => void }) {
  return (
    <div>
      <p className="muted" style={{ margin: 0 }}>
        {COMMENTARY_OFFLINE}
      </p>
      <button type="button" className="commentary-open" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

/** One paragraph of Ibn Kathir. A hadith or du'a he quotes in Arabic reads
 *  right to left, on the right; the English stays as it is. */
export function CommentaryParagraph({
  text,
  style,
}: {
  text: string;
  style?: CSSProperties;
}) {
  if (isArabicParagraph(text)) {
    return (
      <p className="tafsir-ar-line" dir="rtl" lang="ar" style={style}>
        {text}
      </p>
    );
  }
  return <p style={style}>{text}</p>;
}
