import { listenFromLabel } from "@mindfulverse/core/recitation";
import type { Ayah } from "@mindfulverse/core/types";
import { memo } from "react";

import { useShareFeedback } from "../lib/useShareFeedback";
import { commentaryLabel, coveringFor, deeperLookTitle } from "./Commentary";
import type { TafsirIndex } from "./Commentary";
import RecitedArabic from "./RecitedArabic";

// Memoised: while a surah is recited, only the verse being read re-renders.
function VerseBlock({
  ayah,
  id,
  index,
  onCommentary,
  flash = false,
  reciting = null,
  onListen,
}: {
  ayah: Ayah;
  id: string;
  index: TafsirIndex | null;
  onCommentary: (a: Ayah) => void;
  /** Briefly highlighted after a deep link lands here. */
  flash?: boolean;
  /** The words being recited, when this verse is. */
  reciting?: readonly number[] | null;
  /** Plays the recitation from this verse. */
  onListen?: (ayah: number) => void;
}) {
  const share = useShareFeedback("reader");
  const covering = coveringFor(index, ayah);
  return (
    <article
      id={id}
      className={reciting ? "verse reciting" : flash ? "verse flash" : "verse"}
      style={{ scrollMarginTop: 16 }}
    >
      <div className="verse-head">
        <span className="roundel">{ayah.ayah}</span>
        <span className="rule" />
      </div>
      <p className="arabic" lang="ar" dir="rtl">
        {reciting ? (
          <RecitedArabic arabic={ayah.arabic} words={reciting} />
        ) : (
          ayah.arabic
        )}
      </p>
      <p className="translation">{ayah.translation}</p>
      <div
        style={{
          alignItems: "center",
          display: "flex",
          flexWrap: "wrap",
          gap: 18,
        }}
      >
        <button
          type="button"
          className="commentary-open"
          disabled={covering === null}
          aria-label={covering === null ? undefined : deeperLookTitle(ayah)}
          onClick={() => onCommentary(ayah)}
        >
          {commentaryLabel(index, ayah)}
        </button>
        <button
          type="button"
          className="commentary-open"
          aria-label={share.label ? undefined : `Share ${ayah.verseKey}`}
          onClick={() => void share.share(ayah)}
        >
          {share.label ?? "Share"}
        </button>
        {onListen && (
          <button
            type="button"
            className="commentary-open"
            aria-label={listenFromLabel(ayah.verseKey)}
            onClick={() => onListen(ayah.ayah)}
          >
            Listen
          </button>
        )}
      </div>
    </article>
  );
}

export default memo(VerseBlock);
