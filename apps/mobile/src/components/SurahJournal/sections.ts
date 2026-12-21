const NON_ALNUM = /[^a-z0-9]+/gu;
const EDGE_DASHES = /^-+|-+$/gu;

/** "Al-Baqarah" -> "mindfulverse-al-baqarah", the web's export file name. */
export function exportBaseName(surahName: string): string {
  const slug = surahName
    .toLowerCase()
    .replaceAll(NON_ALNUM, "-")
    .replaceAll(EDGE_DASHES, "");
  return `mindfulverse-${slug}`;
}

/** "A week on: Did it. note", as the web page shows a follow-up. */
export function followUpLine(
  answer: string | null,
  note: string,
  body: string
): string {
  if (!answer) {
    return `A week on: ${body}`;
  }
  return `A week on: ${answer}${note ? `. ${note}` : ""}`;
}
