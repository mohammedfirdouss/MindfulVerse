// Corrections to the source datasets, applied on every `npm run build:data`.
// Only surah names and introductions are corrected. The Qur'an text, the
// translation and the commentaries are never edited.

const SURAH_NAMES = { 21: "Al-Anbiya" };

// Slips in one introduction that the spacing rules below can't fix.
const INTRODUCTION_FIXES = {
  5: ["Prophet. . Incidentally", "Prophet. Incidentally"],
  18: ["Companions of' the", "Companions of the"],
  33: ["ignorance, ,to remain", "ignorance, to remain"],
  53: ["minor errors.'' .", "minor errors.''"],
};

export const surahName = (surah, sourceName) =>
  SURAH_NAMES[surah] ?? sourceName;

export function tidyIntroduction(surah, sourceText) {
  let text = sourceText;
  const fix = INTRODUCTION_FIXES[surah];
  if (fix) {
    const [wrong, right] = fix;
    if (!text.includes(wrong)) {
      throw new Error(
        `The introduction to surah ${surah} no longer says "${wrong}". Check its entry in data-corrections.mjs.`
      );
    }
    text = text.replace(wrong, right);
  }
  return (
    text
      // A space on the wrong side of the mark: `he says :"When` or `long ,it`.
      .replaceAll(/ +([,:;])(?=["\p{L}])/gu, "$1 ")
      .replaceAll(/ +([!,.:;?])/gu, "$1")
  );
}
