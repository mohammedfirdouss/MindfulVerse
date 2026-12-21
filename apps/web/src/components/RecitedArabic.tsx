import { wordRanges } from "@mindfulverse/core/recitation";
import { markShared } from "@mindfulverse/core/similar";

/** The Arabic exactly as it is, with the word being recited wrapped so it
 *  can be lit. Screen readers hear the verse once, not every word. */
export default function RecitedArabic({
  arabic,
  words,
}: {
  arabic: string;
  words: readonly number[];
}) {
  let offset = 0;
  return markShared(arabic, wordRanges(words)).map((part) => {
    const at = offset;
    offset += part.text.length;
    return part.shared ? (
      <span key={at} className="word-now">
        {part.text}
      </span>
    ) : (
      part.text
    );
  });
}
