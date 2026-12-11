import { listenFromLabel } from "@mindfulverse/core/recitation";
import type { Ayah } from "@mindfulverse/core/types";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useShareFeedback } from "../lib/useShareFeedback";
import {
  CommentaryBody,
  commentaryLabel,
  deeperLookTitle,
  coveringFor,
} from "./Commentary";
import type { Tafsir, TafsirIndex } from "./Commentary";
import Sheet from "./Sheet";

/** A verse tapped in Reading mode: its translation and what you can do with it.
 *  Commentary opens inside the same sheet, so there is one history entry. */
export default function VerseSheet({
  ayah,
  index,
  tafsir,
  onClose,
  onListen,
}: {
  ayah: Ayah;
  index: TafsirIndex | null;
  tafsir: Tafsir;
  onClose: () => void;
  /** Plays the recitation from this verse. */
  onListen?: (ayah: number) => void;
}) {
  const [showCommentary, setShowCommentary] = useState(false);
  const share = useShareFeedback("reader");
  const covering = coveringFor(index, ayah);

  function openCommentary() {
    if (covering === null) {
      return;
    }
    setShowCommentary(true);
  }

  const inCommentary = showCommentary && covering !== null;
  return (
    <Sheet
      label={`Verse ${ayah.verseKey}`}
      title={inCommentary ? deeperLookTitle(ayah) : `Verse ${ayah.verseKey}`}
      onClose={onClose}
    >
      {inCommentary ? (
        <>
          <button
            type="button"
            className="link-btn"
            style={{ marginBottom: 14 }}
            onClick={() => setShowCommentary(false)}
          >
            ← Back to the verse
          </button>
          <CommentaryBody
            ayah={ayah}
            source={covering}
            onNavigate={onClose}
            onExpand={() => tafsir.request(ayah.surah)}
            text={tafsir.textFor(ayah, covering)}
            failed={tafsir.failedFor(ayah.surah)}
          />
        </>
      ) : (
        <>
          <p
            className="arabic"
            lang="ar"
            dir="rtl"
            style={{ fontSize: "1.5rem", lineHeight: 2, margin: "0 0 12px" }}
          >
            {ayah.arabic}
          </p>
          <p className="translation" style={{ margin: "0 0 6px" }}>
            {ayah.translation}
          </p>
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
              onClick={openCommentary}
            >
              {commentaryLabel(index, ayah)}
            </button>
            <button
              type="button"
              className="commentary-open"
              onClick={() => void share.share(ayah)}
            >
              {share.label ?? "Share"}
            </button>
            {onListen && (
              <button
                type="button"
                className="commentary-open"
                aria-label={listenFromLabel(ayah.verseKey)}
                onClick={() => {
                  onListen(ayah.ayah);
                  onClose();
                }}
              >
                Listen
              </button>
            )}
            <Link
              className="commentary-open"
              to={`/tadabbur/${ayah.surah}?v=${ayah.ayah}`}
              replace
            >
              Reflect on this verse
            </Link>
          </div>
        </>
      )}
    </Sheet>
  );
}
