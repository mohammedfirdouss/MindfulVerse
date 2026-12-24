import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import { loadSurahSaadi, loadSurahTafsir } from "@mindfulverse/core/data";
import type { TafsirChoice } from "@mindfulverse/core/tafsirChoice";
import { SAADI_CREDIT, TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import {
  coveringAyah,
  tafsirHeading,
  tafsirOpenLabel,
} from "@mindfulverse/core/tafsirGroup";
import type {
  Ayah,
  SaadiEntry,
  SurahSaadi,
  SurahTafsir,
} from "@mindfulverse/core/types";
import { useCallback, useId, useState } from "react";
import type { ReactNode } from "react";

import OthersReflections from "./OthersReflections";
import RelatedVerses from "./RelatedVerses";
import Sheet from "./Sheet";
import SimilarWording from "./SimilarWording";
import {
  CommentaryOffline,
  CommentaryParagraph,
  SaadiText,
  TafsirChoiceTabs,
  tafsirName,
  useSaadiIndex,
  useTafsirChoice,
} from "./TafsirChoice";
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
 *  spans surahs (a juz) never shows one surah's commentary on another's verse.
 *  Ibn Kathir and as-Sa'di load apart: only the one being read downloads. */
export function useTafsir() {
  const [bySurah, setBySurah] = useState<Record<number, SurahTafsir>>({});
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const [saadi, setSaadi] = useState<Record<number, SurahSaadi>>({});
  const [saadiFailed, setSaadiFailed] = useState<Record<number, boolean>>({});

  const request = useCallback((surah: number) => {
    setFailed((f) => ({ ...f, [surah]: false }));
    loadSurahTafsir(surah)
      .then((t) => setBySurah((b) => ({ ...b, [surah]: t })))
      .catch(() => setFailed((f) => ({ ...f, [surah]: true })));
  }, []);

  const requestSaadi = useCallback((surah: number) => {
    setSaadiFailed((f) => ({ ...f, [surah]: false }));
    loadSurahSaadi(surah)
      .then((t) => setSaadi((b) => ({ ...b, [surah]: t })))
      .catch(() => setSaadiFailed((f) => ({ ...f, [surah]: true })));
  }, []);

  function textFor(a: Ayah, source: number): string | null {
    const t = bySurah[a.surah];
    return t ? (t[String(source)] ?? "") : null;
  }

  function failedFor(surah: number): boolean {
    return !!failed[surah] && !bySurah[surah];
  }

  function saadiFor(a: Ayah, source: number): SaadiEntry | null {
    const t = saadi[a.surah];
    return t ? (t[String(source)] ?? { text: [] }) : null;
  }

  function saadiFailedFor(surah: number): boolean {
    return !!saadiFailed[surah] && !saadi[surah];
  }

  return {
    failedFor,
    request,
    requestSaadi,
    saadiFailedFor,
    saadiFor,
    textFor,
  };
}

export type Tafsir = ReturnType<typeof useTafsir>;

function IbnKathirText({ text }: { text: string }) {
  return (
    <>
      {commentaryParagraphs(text).map((p, i) => (
        <CommentaryParagraph key={i} text={p} />
      ))}
      <p className="muted tafsir-credit">{TAFSIR_CREDIT}</p>
    </>
  );
}

export function CommentaryBody({
  ayah,
  index,
  tafsir,
  onNavigate,
}: {
  ayah: Ayah;
  index: TafsirIndex | null;
  /** Called when a related verse is followed, so the sheet can close. */
  onNavigate: () => void;
  tafsir: Tafsir;
}) {
  // Folded until asked for: it is long, and its file is the largest download.
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useTafsirChoice();
  const bodyId = useId();
  const isSaadi = choice === "saadi";
  const surahKey = String(ayah.surah);
  const { index: saadiIndex, retry: retrySaadiIndex } = useSaadiIndex(isSaadi);
  const ibnKathirGroup = useTafsirGroup(ayah, index?.[surahKey] ?? []);
  const saadiGroup = useTafsirGroup(ayah, saadiIndex?.[surahKey] ?? []);
  const group = isSaadi ? saadiGroup : ibnKathirGroup;
  const saadiCovering = saadiIndex
    ? coveringAyah(saadiIndex[surahKey] ?? [], ayah.ayah)
    : null;

  function load(next: TafsirChoice) {
    if (next === "saadi") {
      tafsir.requestSaadi(ayah.surah);
    } else {
      tafsir.request(ayah.surah);
    }
  }

  function retry() {
    if (isSaadi && saadiIndex === null) {
      retrySaadiIndex();
    }
    load(choice);
  }

  function toggle() {
    if (!open) {
      load(choice);
    }
    setOpen(!open);
  }

  function choose(next: TafsirChoice) {
    setChoice(next);
    if (open) {
      load(next);
    }
  }

  let body: ReactNode;
  if (isSaadi) {
    const entry =
      saadiCovering === null ? null : tafsir.saadiFor(ayah, saadiCovering);
    if (tafsir.saadiFailedFor(ayah.surah) || saadiIndex === null) {
      body = <CommentaryOffline onRetry={retry} />;
    } else if (entry === null) {
      body = <p className="muted">Opening the commentary…</p>;
    } else {
      body = (
        <div className="tafsir">
          <TafsirGroup group={group} />
          <SaadiText entry={entry} />
          <p className="muted tafsir-credit">{SAADI_CREDIT}</p>
        </div>
      );
    }
  } else {
    const text = tafsir.textFor(ayah, coveringFor(index, ayah) ?? ayah.ayah);
    if (tafsir.failedFor(ayah.surah)) {
      body = <CommentaryOffline onRetry={retry} />;
    } else if (text === null) {
      body = <p className="muted">Opening the commentary…</p>;
    } else {
      body = (
        <div className="tafsir">
          <TafsirGroup group={group} />
          <IbnKathirText text={text} />
        </div>
      );
    }
  }

  const name = tafsirName(choice);
  return (
    <>
      <VerseWords ayah={ayah} />
      <VerseBrief ayah={ayah} />
      <RelatedVerses ayah={ayah} onNavigate={onNavigate} />
      <SimilarWording ayah={ayah} onNavigate={onNavigate} />
      <OthersReflections ayah={ayah} />
      <TafsirChoiceTabs choice={choice} onChoose={choose} />
      <h3 className="deeper-heading">{tafsirHeading(group, name)}</h3>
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
        tafsir={tafsir}
      />
    </Sheet>
  );
}
