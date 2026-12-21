import type { ExportInput } from "@mindfulverse/core/journalExport";

import type { PdfFonts } from "./journalPdf";

// The app's own faces as static TrueType (PDF viewers need TrueType, not WOFF2).
async function fontBytes(name: string): Promise<ArrayBuffer> {
  const res = await fetch(`/fonts/pdf/${name}.ttf`);
  if (!res.ok) {
    throw new Error(`font ${name}`);
  }
  return res.arrayBuffer();
}

async function loadFonts(): Promise<PdfFonts> {
  const [regular, semibold, text] = await Promise.all([
    fontBytes("outfit-regular"),
    fontBytes("outfit-semibold"),
    fontBytes("literata-regular"),
  ]);
  return { regular, semibold, text };
}

const load = () => Promise.all([import("./journalPdf"), loadFonts()]);
let parts: ReturnType<typeof load> | null = null;

async function loadParts(): ReturnType<typeof load> {
  parts ??= load();
  try {
    return await parts;
  } catch (error) {
    parts = null; // so the next tap tries again
    throw error;
  }
}

/** Starts fetching the PDF maker (about 500 KB) and its fonts, so they are
 *  on their way before the person picks PDF. Fails quietly: picking PDF
 *  tries again and says so if it can't. */
export function preparePdf(): void {
  loadParts().catch(() => {});
}

export async function makeJournalPdf(input: ExportInput): Promise<Uint8Array> {
  const [{ buildJournalPdf }, fonts] = await loadParts();
  return buildJournalPdf(input, fonts);
}
