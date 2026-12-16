import {
  loadSurahAyahs,
  loadSurahs,
  loadTafsirIndex,
  loadThemes,
} from "@mindfulverse/core/data";
import { parseVerseId, verseId } from "@mindfulverse/core/divisions";
import { recordLastRead } from "@mindfulverse/core/progress";
import {
  getReadView,
  getSizeKey,
  saveReadView,
  saveSizeKey,
  scaleFor,
} from "@mindfulverse/core/readingPrefs";
import type { ReadView } from "@mindfulverse/core/readingPrefs";
import { followScroll } from "@mindfulverse/core/recitationFollow";
import { countWords } from "@mindfulverse/core/similar";
import { tafsirGroups } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, SurahMeta, Theme } from "@mindfulverse/core/types";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { DyeRule, TitlePlate } from "../components/Adire";
import BackLink from "../components/BackLink";
import { CommentarySheet, useTafsir } from "../components/Commentary";
import type { TafsirIndex } from "../components/Commentary";
import ContentsSheet from "../components/ContentsSheet";
import type { ContentsTarget } from "../components/ContentsSheet";
import ReaderTools from "../components/ReaderTools";
import ReadingText, { BASMALAH } from "../components/ReadingText";
import RecitationDock from "../components/RecitationDock";
import TafsirText from "../components/TafsirText";
import VerseBlock from "../components/VerseBlock";
import VerseSheet from "../components/VerseSheet";
import {
  landingFor,
  findVerseElement,
  useHoldVerse,
} from "../lib/useHoldVerse";
import { useLastReadTracker } from "../lib/useLastReadTracker";
import { usePrefersReducedMotion } from "../lib/usePrefersReducedMotion";
import { RECITATION_URL, useRecitation } from "../lib/useRecitation";
import NotFound from "./NotFound";

import "./reader.css";

type Status = "loading" | "ready" | "error";

const SURAH_PARAM_RE = /^\d{1,3}$/u;
const SURAH_COUNT = 114;
const FLASH_MS = 1600;
// Space kept clear above the recited verse or word.
const FOLLOW_TOP = 16;
// After the reader scrolls by hand, the recitation waits this long (or for
// the next verse) before following again.
const FOLLOW_PAUSE_MS = 4000;
const SCROLL_KEYS = new Set([
  "ArrowDown",
  "ArrowUp",
  "End",
  "Home",
  "PageDown",
  "PageUp",
  " ",
]);

/** The first verse showing below the top of the screen. */
function verseInView(): number {
  for (const el of document.querySelectorAll("article.verse, .rv")) {
    if (el.getBoundingClientRect().bottom > 80) {
      return parseVerseId(el.id)?.ayah ?? 1;
    }
  }
  return 1;
}

// Keyed on the surah so moving to the next one starts from clean state — an
// in-flight tafsir fetch can't land on the wrong surah.
export default function Surah() {
  const { surah } = useParams<{ surah: string }>();
  const surahNumber = Number(surah);
  const isValid =
    SURAH_PARAM_RE.test(surah ?? "") &&
    surahNumber >= 1 &&
    surahNumber <= SURAH_COUNT;
  if (!isValid) {
    return <NotFound />;
  }
  return <SurahReader key={surah} />;
}

function SurahReader() {
  const { surah } = useParams<{ surah: string }>();
  const [params] = useSearchParams();
  const surahNumber = Number(surah);

  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [index, setIndex] = useState<TafsirIndex | null>(null);
  const tafsir = useTafsir();
  const [meta, setMeta] = useState<SurahMeta | undefined>(undefined);
  const [status, setStatus] = useState<Status>("loading");
  const [openAyah, setOpenAyah] = useState<Ayah | null>(null);
  const [view, setView] = useState<ReadView>(getReadView);
  const [sizeKey, setSizeKey] = useState<string>(getSizeKey);
  const [selected, setSelected] = useState<Ayah | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  // Titled passages (for Contents) are a help, never a blocker.
  const [allThemes, setAllThemes] = useState<Theme[]>([]);
  const [allSurahs, setAllSurahs] = useState<SurahMeta[]>([]);
  const [contentsOpen, setContentsOpen] = useState(false);
  const navigate = useNavigate();
  const canListen = RECITATION_URL !== null;
  const wordCounts = useMemo(
    () => ayahs.map((a) => countWords(a.arabic)),
    [ayahs]
  );
  const recitation = useRecitation(
    surahNumber,
    RECITATION_URL ?? "",
    wordCounts
  );
  const reciting = "ayah" in recitation.state ? recitation.state : null;
  const recitingAyah = reciting?.ayah ?? null;
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    let active = true;

    if (!Number.isFinite(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      setStatus("error");
      return;
    }

    setStatus("loading");

    // The tafsir text itself (up to 1.3MB for long surahs) is NOT loaded here —
    // only a ~6KB index of which ayahs have entries. Text loads on first tap.
    Promise.all([
      loadSurahAyahs(surahNumber),
      loadTafsirIndex().catch<Record<string, number[]> | null>(() => null),
      loadSurahs().catch<SurahMeta[]>(() => []),
    ])
      .then(([ayahData, indexData, surahList]) => {
        if (!active) {
          return;
        }
        setAyahs(ayahData);
        setIndex(indexData);
        setMeta(surahList.find((s) => s.number === surahNumber));
        setAllSurahs(surahList);
        setStatus("ready");
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [surahNumber]);

  // The titled passages (about 300 KB) only feed Contents, so they wait until
  // the verses are on screen instead of competing with them.
  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    let active = true;
    loadThemes()
      .then((themes) => {
        if (active) {
          setAllThemes(themes);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [status]);

  useEffect(() => {
    document.title = meta
      ? `${meta.name} | MindfulVerse`
      : "Read | MindfulVerse";
  }, [meta]);

  // The Tafsir view waits for its text, so the page never grows under you.
  const { request: requestTafsir } = tafsir;
  const opening = view === "tafsir" && !tafsir.settled(surahNumber);
  const shownView = opening ? "opening" : view;
  useEffect(() => {
    if (status === "ready" && view === "tafsir") {
      requestTafsir(surahNumber);
    }
  }, [status, view, surahNumber, requestTafsir]);
  const groups = useMemo(
    () => tafsirGroups(index?.[String(surahNumber)] ?? [], ayahs),
    [index, ayahs, surahNumber]
  );

  // Deep link (?v=n): scroll there once per navigation, in either view. The
  // guard keeps a view switch or a closing sheet from jumping back to it
  // (this component is keyed on the surah, so the guard resets with it).
  const jumpedTo = useRef<string | null>(null);
  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    if (opening) {
      return;
    }
    const raw = params.get("v");
    if (raw === jumpedTo.current) {
      return;
    }
    jumpedTo.current = raw;
    const v = Number(raw);
    if (!Number.isFinite(v) || v < 1) {
      return;
    }
    const el = findVerseElement(surahNumber, v, surahNumber);
    if (!el) {
      return;
    }
    landingFor(el).scrollIntoView({ block: "start" });
    recordLastRead(surahNumber, v);
    setFlashKey(`${surahNumber}:${v}`);
  }, [status, opening, params, surahNumber]);

  // The glow on a jumped-to verse fades by itself.
  useEffect(() => {
    if (flashKey === null) {
      return;
    }
    const t = window.setTimeout(() => setFlashKey(null), FLASH_MS);
    return () => window.clearTimeout(t);
  }, [flashKey]);

  // A scroll by hand pauses following until the next verse or a short wait.
  const dockRoom = useRef(0);
  const handScrollAt = useRef(0);
  const listening = recitingAyah !== null;
  useEffect(() => {
    if (!listening) {
      return;
    }
    const mark = () => {
      handScrollAt.current = Date.now();
    };
    const onKey = (e: KeyboardEvent) => {
      const inControl =
        e.target instanceof Element &&
        e.target.closest("button, input, select, textarea") !== null;
      if (SCROLL_KEYS.has(e.key) && !inControl) {
        mark();
      }
    };
    window.addEventListener("wheel", mark, { passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", mark);
      window.removeEventListener("touchmove", mark);
      window.removeEventListener("keydown", onKey);
    };
  }, [listening]);

  useEffect(() => {
    handScrollAt.current = 0;
  }, [recitingAyah]);

  // Keep the verse being recited, or in a long verse the word, on screen
  // and clear of the dock, moving only when it leaves.
  const recitingWords = reciting?.words;
  useEffect(() => {
    if (recitingAyah === null) {
      return;
    }
    if (Date.now() - handScrollAt.current < FOLLOW_PAUSE_MS) {
      return;
    }
    const el = findVerseElement(surahNumber, recitingAyah, surahNumber);
    if (!el) {
      return;
    }
    const word = el.querySelector(".word-now")?.getBoundingClientRect() ?? null;
    const delta = followScroll(el.getBoundingClientRect(), word, {
      bottom: window.innerHeight - dockRoom.current,
      top: FOLLOW_TOP,
    });
    if (delta !== 0) {
      window.scrollBy({
        behavior: reducedMotion ? "auto" : "smooth",
        top: delta,
      });
    }
  }, [recitingAyah, recitingWords, surahNumber, view, reducedMotion]);

  useLastReadTracker(status === "ready", surahNumber, shownView);
  const holdVerse = useHoldVerse(shownView, surahNumber);

  function chooseView(v: ReadView) {
    if (!opening) {
      holdVerse();
    }
    setView(v);
    saveReadView(v);
  }

  function chooseSize(k: string) {
    setSizeKey(k);
    saveSizeKey(k);
  }

  // Out-of-range numbers are caught in the jump sheet; a missing row is a no-op.
  function goToVerse(n: number) {
    const el = document.getElementById(
      view === "translation" ? `v${n}` : verseId(surahNumber, n)
    );
    if (!el) {
      return;
    }
    landingFor(el).scrollIntoView({ behavior: "smooth", block: "start" });
    recordLastRead(surahNumber, n);
    setFlashKey(`${surahNumber}:${n}`);
  }

  // Closing a sheet steps history back (Sheet.tsx); act only once that has
  // landed, so a jump isn't undone by scroll restoration and a navigation
  // isn't swallowed by the back step.
  function goFromContents(target: ContentsTarget) {
    setContentsOpen(false);
    let done = false;
    const run = () => {
      if (done) {
        return;
      }
      done = true;
      window.removeEventListener("popstate", soon);
      if (target.kind === "intro") {
        navigate(`/tadabbur/${target.surah}`);
      } else if (target.surah === surahNumber) {
        goToVerse(target.verse);
      } else {
        navigate(`/read/${target.surah}?v=${target.verse}`);
      }
    };
    const soon = () => window.setTimeout(run, 30);
    window.addEventListener("popstate", soon);
    window.setTimeout(run, 250);
  }

  return (
    <div style={{ ["--read-scale" as string]: String(scaleFor(sizeKey)) }}>
      <BackLink to="/read">All surahs</BackLink>
      <div className="surah-plate">
        <TitlePlate
          surah={surahNumber}
          name={meta ? meta.name : `Surah ${surahNumber}`}
          ayahCount={meta?.ayahCount}
        />
      </div>

      {status === "ready" && ayahs.length > 0 && (
        <div className="surah-toolbar">
          <ReaderTools
            sizeKey={sizeKey}
            onSize={chooseSize}
            view={view}
            onView={chooseView}
            maxVerse={meta?.ayahCount ?? ayahs.length}
            onJump={goToVerse}
          />
        </div>
      )}

      {status === "ready" && ayahs.length > 0 && allSurahs.length > 0 && (
        <button
          type="button"
          className="contents-open"
          aria-haspopup="dialog"
          onClick={() => setContentsOpen(true)}
        >
          Contents
        </button>
      )}

      {contentsOpen && (
        <ContentsSheet
          surahs={allSurahs}
          themes={allThemes}
          current={surahNumber}
          onGo={goFromContents}
          onClose={() => setContentsOpen(false)}
        />
      )}

      {status === "loading" && <p className="muted">Loading…</p>}

      {status === "error" && (
        <div className="card">
          <p className="soft" style={{ margin: 0 }}>
            This surah isn’t ready to read yet. Please check back soon.
          </p>
        </div>
      )}

      {status === "ready" && (
        <div>
          {view === "tafsir" && (
            <TafsirText
              groups={groups}
              tafsir={tafsir}
              activeKey={selected?.verseKey ?? flashKey}
              reciting={
                reciting && {
                  verseKey: `${surahNumber}:${reciting.ayah}`,
                  words: reciting.words,
                }
              }
              onSelect={setSelected}
            />
          )}
          {view === "reading" && (
            <>
              {surahNumber !== 1 && surahNumber !== 9 && (
                <DyeRule className="reading-rule" />
              )}
              <ReadingText
                ayahs={ayahs}
                headings={false}
                activeKey={selected?.verseKey ?? flashKey}
                reciting={
                  reciting && {
                    verseKey: `${surahNumber}:${reciting.ayah}`,
                    words: reciting.words,
                  }
                }
                onSelect={setSelected}
              />
            </>
          )}
          {view === "translation" && (
            <>
              {surahNumber !== 1 && surahNumber !== 9 && (
                <div className="surah-opening">
                  <DyeRule />
                  <p className="arabic" lang="ar" dir="rtl">
                    {BASMALAH}
                  </p>
                </div>
              )}
              {ayahs.map((a) => (
                <VerseBlock
                  key={a.verseKey}
                  ayah={a}
                  id={`v${a.ayah}`}
                  index={index}
                  onCommentary={setOpenAyah}
                  flash={flashKey === a.verseKey}
                  reciting={reciting?.ayah === a.ayah ? reciting.words : null}
                  onListen={canListen ? recitation.play : undefined}
                />
              ))}
            </>
          )}
          {surahNumber < 114 && (
            <div style={{ padding: "28px 0 8px" }}>
              <Link to={`/read/${surahNumber + 1}`} className="btn secondary">
                Next surah
              </Link>
            </div>
          )}
        </div>
      )}

      {openAyah && (
        <CommentarySheet
          ayah={openAyah}
          index={index}
          tafsir={tafsir}
          onClose={() => setOpenAyah(null)}
        />
      )}

      {selected && (
        <VerseSheet
          ayah={selected}
          index={index}
          tafsir={tafsir}
          onClose={() => setSelected(null)}
          onListen={canListen ? recitation.play : undefined}
        />
      )}

      {status === "ready" && canListen && (
        <RecitationDock
          recitation={recitation}
          onListen={() => recitation.play(verseInView())}
          onRoom={(px) => {
            dockRoom.current = px;
          }}
        />
      )}
    </div>
  );
}
