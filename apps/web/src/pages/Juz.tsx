import {
  loadDivisions,
  loadSurahAyahs,
  loadSurahs,
  loadTafsirIndex,
} from "@mindfulverse/core/data";
import { juzOf, spansInRange, verseId } from "@mindfulverse/core/divisions";
import { recordLastRead } from "@mindfulverse/core/progress";
import {
  getReadView,
  getSizeKey,
  saveReadView,
  saveSizeKey,
  scaleFor,
} from "@mindfulverse/core/readingPrefs";
import type { ReadView } from "@mindfulverse/core/readingPrefs";
import { tafsirGroups } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, Division } from "@mindfulverse/core/types";
import { useEffect, useRef, useState, useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import BackLink from "../components/BackLink";
import { CommentarySheet, useTafsir } from "../components/Commentary";
import type { TafsirIndex } from "../components/Commentary";
import ReaderTools from "../components/ReaderTools";
import ReadingText, { BASMALAH } from "../components/ReadingText";
import TafsirText from "../components/TafsirText";
import VerseBlock from "../components/VerseBlock";
import VerseSheet from "../components/VerseSheet";
import { landingFor, useHoldVerse } from "../lib/useHoldVerse";
import { useLastReadTracker } from "../lib/useLastReadTracker";
import NotFound from "./NotFound";

import "./reader.css";

const JUZ_PARAM_RE = /^\d{1,2}$/u;
const JUZ_COUNT = 30;
const FLASH_MS = 1600;
const VERSE_KEY_RE = /^\d+:\d+$/u;

// Keyed on the juz so moving to the next one starts from clean state.
export default function Juz() {
  const { n } = useParams<{ n: string }>();
  const juz = Number(n);
  const isValid = JUZ_PARAM_RE.test(n ?? "") && juz >= 1 && juz <= JUZ_COUNT;
  if (!isValid) {
    return <NotFound />;
  }
  return <JuzReader key={n} />;
}

function JuzReader() {
  const { n } = useParams<{ n: string }>();
  const juz = Number(n);
  const [params] = useSearchParams();

  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  // Every verse of the surahs here: a group can start before the juz does.
  const [whole, setWhole] = useState<Ayah[]>([]);
  const [range, setRange] = useState<Division | null>(null);
  const [hizbs, setHizbs] = useState<Division[]>([]);
  const [surahNames, setSurahNames] = useState<Map<number, string>>(new Map());
  const [index, setIndex] = useState<TafsirIndex | null>(null);
  const [missing, setMissing] = useState<number[]>([]);
  const [view, setView] = useState<ReadView>(getReadView);
  const [sizeKey, setSizeKey] = useState<string>(getSizeKey);
  const [selected, setSelected] = useState<Ayah | null>(null);
  const [openAyah, setOpenAyah] = useState<Ayah | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const tafsir = useTafsir();

  useEffect(() => {
    document.title = `Juz ${juz} | MindfulVerse`;
  }, [juz]);

  useEffect(() => {
    let active = true;
    if (!Number.isInteger(juz) || juz < 1 || juz > 30) {
      setStatus("error");
      return;
    }
    (async () => {
      try {
        const [divs, surahs, idx] = await Promise.all([
          loadDivisions(),
          loadSurahs(),
          loadTafsirIndex().catch(() => null),
        ]);
        const r = divs.juz.find((j) => j.n === juz);
        if (!r) {
          throw new Error(`juz ${juz}`);
        }
        const counts = new Map(surahs.map((s) => [s.number, s.ayahCount]));
        const spans = spansInRange(r.first, r.last, counts);
        const slices = await Promise.all(
          spans.map((sp) => loadSurahAyahs(sp.surah).catch(() => null))
        );
        if (!active) {
          return;
        }
        setRange(r);
        setHizbs(divs.hizb.filter((h) => juzOf(h.first, divs) === juz));
        setSurahNames(new Map(surahs.map((s) => [s.number, s.name])));
        setIndex(idx);
        setMissing(
          spans.filter((_, i) => slices[i] === null).map((sp) => sp.surah)
        );
        setWhole(slices.flatMap((s) => s ?? []));
        setAyahs(
          slices.flatMap((s, i) =>
            (s ?? []).filter(
              (a) => a.ayah >= spans[i].from && a.ayah <= spans[i].to
            )
          )
        );
        setStatus("ready");
      } catch {
        if (active) {
          setStatus("error");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [juz]);

  const groups = useMemo(() => {
    const here = new Set(ayahs.map((a) => a.verseKey));
    return [...new Set(ayahs.map((a) => a.surah))]
      .flatMap((s) =>
        tafsirGroups(
          index?.[String(s)] ?? [],
          whole.filter((a) => a.surah === s)
        )
      )
      .filter((g) => g.some((a) => here.has(a.verseKey)));
  }, [ayahs, whole, index]);

  // The Tafsir view waits for its text, so the page never grows under you.
  const { request: requestTafsir } = tafsir;
  const opening =
    view === "tafsir" && !groups.every((g) => tafsir.settled(g[0].surah));
  const shownView = opening ? "opening" : view;
  useEffect(() => {
    if (view === "tafsir") {
      for (const s of new Set(groups.map((g) => g[0].surah))) {
        requestTafsir(s);
      }
    }
  }, [view, groups, requestTafsir]);

  // Deep link (?v=S:A): scroll there once per navigation and glow briefly.
  // The guard keeps a view switch or a closing sheet from jumping back to it
  // (this component is keyed on the juz, so the guard resets with it).
  const jumpedTo = useRef<string | null>(null);
  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    if (opening) {
      return;
    }
    const key = params.get("v");
    if (key === jumpedTo.current) {
      return;
    }
    jumpedTo.current = key;
    if (!key || !VERSE_KEY_RE.test(key)) {
      return;
    }
    const [s, a] = key.split(":").map(Number);
    const el = document.getElementById(verseId(s, a));
    if (!el) {
      return;
    }
    landingFor(el).scrollIntoView({ block: "start" });
    recordLastRead(s, a);
    setFlashKey(key);
  }, [status, opening, params]);

  // The glow on a jumped-to verse fades by itself.
  useEffect(() => {
    if (flashKey === null) {
      return;
    }
    const t = window.setTimeout(() => setFlashKey(null), FLASH_MS);
    return () => window.clearTimeout(t);
  }, [flashKey]);

  useLastReadTracker(status === "ready", null, shownView);
  const holdVerse = useHoldVerse(shownView, null);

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

  const name = (s: number) => surahNames.get(s) ?? `Surah ${s}`;
  const rangeLabel = range
    ? (() => {
        const [fs, fa] = range.first.split(":").map(Number);
        const [ls, la] = range.last.split(":").map(Number);
        return `${name(fs)} ${fa} – ${name(ls)} ${la}`;
      })()
    : "";

  // Translation view: one heading per surah section.
  const sections: { surah: number; ayahs: Ayah[] }[] = [];
  for (const a of ayahs) {
    const last = sections.at(-1);
    if (last && last.surah === a.surah) {
      last.ayahs.push(a);
    } else {
      sections.push({ ayahs: [a], surah: a.surah });
    }
  }

  return (
    <div style={{ ["--read-scale" as string]: String(scaleFor(sizeKey)) }}>
      <header style={{ marginBottom: 12 }}>
        <BackLink to="/read?tab=juz">All juz</BackLink>
        <p className="eyebrow" style={{ marginTop: 14 }}>
          Juz
        </p>
        <h1 style={{ marginTop: 2 }}>Juz {juz}</h1>
        {range && (
          <p className="muted" style={{ margin: "4px 0 0" }}>
            {rangeLabel}
          </p>
        )}
        {hizbs.length > 0 && (
          <p
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 16,
              margin: "8px 0 0",
            }}
          >
            {hizbs.map((h) => (
              <Link
                key={h.n}
                to={
                  range && h.first === range.first
                    ? `/read/juz/${juz}`
                    : `/read/juz/${juz}?v=${h.first}`
                }
                replace
              >
                Hizb {h.n}
              </Link>
            ))}
          </p>
        )}
      </header>

      {status === "ready" && (
        <div
          className="surah-toolbar"
          style={{ borderBottom: "1px solid var(--line)" }}
        >
          <ReaderTools
            sizeKey={sizeKey}
            onSize={chooseSize}
            view={view}
            onView={chooseView}
          />
        </div>
      )}

      {status === "loading" && <p className="muted">Loading…</p>}

      {status === "error" && (
        <div className="card">
          <p className="soft" style={{ margin: 0 }}>
            This juz isn’t available right now. Please try again in a little
            while.
          </p>
        </div>
      )}

      {status === "ready" && missing.length > 0 && (
        <p className="soft" style={{ fontSize: ".9rem" }}>
          Part of this juz ({missing.map(name).join(", ")}) couldn’t be loaded
          right now.
        </p>
      )}

      {status === "ready" && view === "tafsir" && (
        <TafsirText
          groups={groups}
          surahNames={surahNames}
          tafsir={tafsir}
          activeKey={selected?.verseKey ?? flashKey}
          onSelect={setSelected}
        />
      )}

      {status === "ready" &&
        view !== "tafsir" &&
        (view === "reading" ? (
          <ReadingText
            ayahs={ayahs}
            surahNames={surahNames}
            headings
            activeKey={selected?.verseKey ?? flashKey}
            onSelect={setSelected}
          />
        ) : (
          sections.map((sec, i) => (
            <section key={sec.surah}>
              <h2
                className={
                  i === 0 ? "reading-surah-name first" : "reading-surah-name"
                }
              >
                <Link to={`/read/${sec.surah}`} style={{ color: "inherit" }}>
                  {name(sec.surah)}
                </Link>
                {sec.ayahs[0].ayah > 1 && (
                  <span className="muted">
                    , from verse {sec.ayahs[0].ayah}
                  </span>
                )}
              </h2>
              {sec.ayahs[0].ayah === 1 &&
                sec.surah !== 1 &&
                sec.surah !== 9 && (
                  <p
                    className="arabic"
                    lang="ar"
                    dir="rtl"
                    style={{ padding: "10px 0 4px", textAlign: "center" }}
                  >
                    {BASMALAH}
                  </p>
                )}
              {sec.ayahs.map((a) => (
                <VerseBlock
                  key={a.verseKey}
                  ayah={a}
                  id={verseId(a.surah, a.ayah)}
                  index={index}
                  onCommentary={setOpenAyah}
                  flash={flashKey === a.verseKey}
                />
              ))}
            </section>
          ))
        ))}

      {status === "ready" && juz < 30 && (
        <div style={{ padding: "28px 0 8px" }}>
          <Link to={`/read/juz/${juz + 1}`} className="btn secondary">
            Next juz
          </Link>
        </div>
      )}

      {selected && (
        <VerseSheet
          ayah={selected}
          index={index}
          tafsir={tafsir}
          onClose={() => setSelected(null)}
        />
      )}
      {openAyah && (
        <CommentarySheet
          ayah={openAyah}
          index={index}
          tafsir={tafsir}
          onClose={() => setOpenAyah(null)}
        />
      )}
    </div>
  );
}
