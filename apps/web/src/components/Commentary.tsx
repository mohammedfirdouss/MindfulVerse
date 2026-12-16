import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import { loadSurahTafsir } from "@mindfulverse/core/data";
import { TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import { tafsirHeading, tafsirOpenLabel } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, SurahTafsir } from "@mindfulverse/core/types";
import { useCallback, useId, useState } from "react";

import { coveringAyah } from "../lib/tafsirCovering";
import OthersReflections from "./OthersReflections";
import RelatedVerses from "./RelatedVerses";
import Sheet from "./Sheet";
import SimilarWording from "./SimilarWording";
import TafsirGroup, { useTafsirGroup } from "./TafsirGroup";
import VerseBrief from "./VerseBrief";
import VerseWords from "./VerseWords";

/** Per-surah list of ayahs that carry a direct Ibn Kathir entry. */
export type TafsirIndex = Record<string, number[]>;

/** The entry covering this ayah (see coveringAyah), or null without one. */
export function coveringFor(index: TafsirIndex | null, a: Ayah): number | null {
  if (!index) {
    return null;
  }
  return coveringAyah(index[String(a.surah)] ?? [], a.ayah);
}

export function commentaryLabel(index: TafsirIndex | null, a: Ayah): string {
  if (!index) {
    return "Commentary isn’t available right now";
  }
  const c = coveringFor(index, a);
  if (c === null) {
    return "No commentary for this verse";
  }
  return "Deeper look";
}

export function deeperLookTitle(a: Ayah): string {
  return `Deeper look at ${a.surah}:${a.ayah}`;
}

/** Loads each surah's tafsir on first request, keyed by surah so a page that
 *  spans surahs (a juz) never shows one surah's commentary on another's verse. */
export function useTafsir() {
  const [bySurah, setBySurah] = useState<Record<number, SurahTafsir>>({});
  const [failed, setFailed] = useState<Record<number, boolean>>({});

  const request = useCallback((surah: number) => {
    setFailed((f) => ({ ...f, [surah]: false }));
    loadSurahTafsir(surah)
      .then((t) => setBySurah((b) => ({ ...b, [surah]: t })))
      .catch(() => setFailed((f) => ({ ...f, [surah]: true })));
  }, []);

  function textFor(a: Ayah, source: number): string | null {
    const t = bySurah[a.surah];
    return t ? (t[String(source)] ?? "") : null;
  }

  function failedFor(surah: number): boolean {
    return !!failed[surah] && !bySurah[surah];
  }

  /** Loaded, or tried and failed. */
  function settled(surah: number): boolean {
    return !!bySurah[surah] || !!failed[surah];
  }

  return { failedFor, request, settled, textFor };
}

export type Tafsir = ReturnType<typeof useTafsir>;

export function CommentaryBody({
  ayah,
  index,
  text,
  failed,
  onNavigate,
  onExpand,
}: {
  ayah: Ayah;
  /** Called when the commentary is unfolded, to fetch it on first need. */
  onExpand: () => void;
  index: TafsirIndex | null;
  /** Called when a related verse is followed, so the sheet can close. */
  onNavigate: () => void;
  /** null while the tafsir file is still downloading. */
  text: string | null;
  failed: boolean;
}) {
  // Folded until asked for: it is long, and its file is the largest download.
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const paragraphs = commentaryParagraphs(text);
  const group = useTafsirGroup(ayah, index?.[String(ayah.surah)] ?? []);

  function toggle() {
    if (!open) {
      onExpand();
    }
    setOpen(!open);
  }

  const body = failed ? (
    <p className="muted">
      The commentary isn’t available offline yet. Try again when you’re
      connected.
    </p>
  ) : text === null ? (
    <p className="muted">Opening the commentary…</p>
  ) : (
    <div className="tafsir">
      <TafsirGroup group={group} />
      {paragraphs.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <p className="muted" style={{ fontSize: "0.8rem", marginTop: 14 }}>
        {TAFSIR_CREDIT}
      </p>
    </div>
  );

  return (
    <>
      <VerseWords ayah={ayah} />
      <VerseBrief ayah={ayah} />
      <RelatedVerses ayah={ayah} onNavigate={onNavigate} />
      <SimilarWording ayah={ayah} onNavigate={onNavigate} />
      <OthersReflections ayah={ayah} />
      <h3 className="deeper-heading">{tafsirHeading(group)}</h3>
      <button
        type="button"
        className="related-topic"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={toggle}
      >
        <span>
          {open
            ? "Hide the commentary"
            : tafsirOpenLabel(group, "Read the full commentary")}
        </span>
        <span aria-hidden="true">{open ? "−" : "+"}</span>
      </button>
      <div id={bodyId}>{open ? body : null}</div>
    </>
  );
}

export function CommentarySheet({
  ayah,
  index,
  tafsir,
  onClose,
}: {
  ayah: Ayah;
  index: TafsirIndex | null;
  tafsir: Tafsir;
  onClose: () => void;
}) {
  const covering = coveringFor(index, ayah);
  if (covering === null) {
    return null;
  }
  return (
    <Sheet
      label={`Deeper look at verse ${ayah.verseKey}`}
      title={deeperLookTitle(ayah)}
      onClose={onClose}
    >
      <CommentaryBody
        ayah={ayah}
        index={index}
        onNavigate={onClose}
        onExpand={() => tafsir.request(ayah.surah)}
        text={tafsir.textFor(ayah, covering)}
        failed={tafsir.failedFor(ayah.surah)}
      />
    </Sheet>
  );
}
