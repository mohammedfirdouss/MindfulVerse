import { loadSurahAyahs, loadSurahs } from "@mindfulverse/core/data";
import { parseFollowUpBody } from "@mindfulverse/core/followUps";
import { getEntries } from "@mindfulverse/core/journal";
import { surahJournal, toLookInto } from "@mindfulverse/core/surahJournal";
import type { SurahJournalItem } from "@mindfulverse/core/surahJournal";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import type { Ayah } from "@mindfulverse/core/types";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { TadabburIcon } from "../components/Adire";
import BackLink from "../components/BackLink";
import EntryBody, { PartList } from "../components/EntryBody";
import { SettingRow } from "../components/SettingRow";
import SurahReflection from "../components/SurahReflection";
import { buildJournalText, formatDate, saveFile } from "../lib/journalExport";
import { surahJournalSections } from "../lib/surahJournalExport";

import "./surah-journal.css";

const MAX_SURAH = 114;
const NON_ALNUM = /[^a-z0-9]+/gu;
const EDGE_DASHES = /^-+|-+$/gu;

function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replaceAll(NON_ALNUM, "-")
    .replaceAll(EDGE_DASHES, "");
}

function Item({ item }: { item: SurahJournalItem }) {
  return (
    <div className="sj-item">
      <p className="soft sj-date">{formatDate(item.entry.createdAt)}</p>
      {item.parts ? (
        <PartList parts={item.parts} />
      ) : (
        <p className="sj-part">{item.entry.body}</p>
      )}
      {item.followUps.map((f) => {
        const { answer, note } = parseFollowUpBody(f.body);
        const text = answer ? `${answer}${note ? `. ${note}` : ""}` : f.body;
        return (
          <p key={f.id} className="soft sj-part">
            {`A week on: ${text}`}
          </p>
        );
      })}
    </div>
  );
}

function SurahJournalPage() {
  const { surah } = useParams<{ surah: string }>();
  const surahNumber = Number(surah);
  const valid =
    Number.isInteger(surahNumber) &&
    surahNumber >= 1 &&
    surahNumber <= MAX_SURAH;

  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [surahName, setSurahName] = useState<string | null>(null);
  const [ayahCount, setAyahCount] = useState(0);
  const [exporting, setExporting] = useState<"pdf" | "txt" | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Entries can land after the first render (cold open, another device).
  const [entries, setEntries] = useState(() => getEntries());
  useEffect(
    () =>
      onSyncStatus((s) => {
        if (s === "synced") {
          setEntries(getEntries());
        }
      }),
    []
  );

  const page = useMemo(
    () => (valid ? surahJournal(entries, surahNumber) : null),
    [valid, surahNumber, entries]
  );

  useEffect(() => {
    if (!valid) {
      return;
    }
    let active = true;
    setAyahs([]);
    setSurahName(null);
    loadSurahs()
      .then((list) => {
        if (active) {
          const meta = list.find((s) => s.number === surahNumber);
          setSurahName(meta?.name ?? `Surah ${surahNumber}`);
          setAyahCount(meta?.ayahCount ?? 0);
        }
      })
      .catch(() => {
        if (active) {
          setSurahName(`Surah ${surahNumber}`);
        }
      });
    loadSurahAyahs(surahNumber)
      .then((data) => {
        if (active) {
          setAyahs(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [valid, surahNumber]);

  const name = surahName ?? `Surah ${surahNumber}`;

  useEffect(() => {
    document.title = valid
      ? `Your page on ${name} | MindfulVerse`
      : "Journal | MindfulVerse";
  }, [valid, name]);

  if (!valid || !page) {
    return (
      <div className="card stack">
        <h2>That surah isn’t here</h2>
        <p className="muted">That surah doesn’t exist.</p>
        <div>
          <Link to="/journal" className="btn secondary">
            Back to your reflections
          </Link>
        </div>
      </div>
    );
  }

  const byKey = new Map(ayahs.map((a) => [a.verseKey, a]));
  const research = toLookInto(page);

  async function download(kind: "pdf" | "txt") {
    if (exporting || !page) {
      return;
    }
    setExporting(kind);
    setExportError(null);
    try {
      const sections = surahJournalSections(page, name, byKey);
      const input = {
        exportedAt: new Date(),
        sections,
        title: `My tadabbur on ${name}`,
      };
      const base = `mindfulverse-${slugOf(name)}`;
      if (kind === "pdf") {
        const { buildJournalPdf } = await import("../lib/journalPdf");
        const bytes = await buildJournalPdf(input);
        await saveFile(bytes as BlobPart, `${base}.pdf`, "application/pdf");
      } else {
        await saveFile(buildJournalText(input), `${base}.txt`, "text/plain");
      }
    } catch {
      setExportError(
        kind === "pdf"
          ? "Couldn’t make the PDF. Try plain text."
          : "Couldn’t save the file. Try again."
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="stack">
      <BackLink to="/journal">Your reflections</BackLink>
      <header>
        <h1>{`Your page on ${name}`}</h1>
      </header>

      {page.isEmpty ? (
        <>
          <p className="soft journal-empty">{`Nothing written on ${name} yet.`}</p>
          <div className="set-group">
            <SettingRow
              icon={<TadabburIcon />}
              title="Begin pondering"
              to={`/tadabbur/${surahNumber}`}
            />
          </div>
        </>
      ) : (
        <>
          <div className="sj-actions">
            <button
              type="button"
              className="btn"
              onClick={() => download("pdf")}
              disabled={exporting !== null}
            >
              {exporting === "pdf" ? "Making your PDF…" : "Save as PDF"}
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => download("txt")}
              disabled={exporting !== null}
            >
              Plain text
            </button>
          </div>
          {exportError && <p className="form-error">{exportError}</p>}

          {page.intention && (
            <section className="card stack" aria-label="My intention">
              <p className="eyebrow" style={{ margin: 0 }}>
                My intention
              </p>
              <blockquote className="sj-quote">
                {page.intention.body}
              </blockquote>
            </section>
          )}

          {page.reflections.length > 0 && (
            <section className="card stack" aria-labelledby="sj-whole">
              <h2 id="sj-whole" style={{ fontSize: "1.15rem" }}>
                On the whole surah
              </h2>
              {page.reflections.map((item) => (
                <Item key={item.entry.id} item={item} />
              ))}
            </section>
          )}

          {research.length > 0 && (
            <section className="card stack" aria-labelledby="sj-research">
              <h2 id="sj-research" style={{ fontSize: "1.15rem" }}>
                To look into
              </h2>
              <ul className="sj-research">
                {research.map((r) => (
                  <li key={r.entryId}>
                    <Link
                      to={`/tadabbur/${surahNumber}?v=${r.ayah}`}
                      className="sj-link"
                      aria-label={`Verse ${r.verseKey}`}
                    >
                      {r.verseKey}
                    </Link>
                    <p className="sj-part">{r.text}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {page.verses.map((v) => {
            const ayah = byKey.get(v.verseKey);
            return (
              <section
                key={v.verseKey}
                className="card stack"
                aria-label={`Verse ${v.verseKey}`}
              >
                <p className="eyebrow" style={{ margin: 0 }}>
                  {v.verseKey}
                </p>
                {ayah && <p className="translation">{ayah.translation}</p>}
                {v.items.map((item) => (
                  <Item key={item.entry.id} item={item} />
                ))}
              </section>
            );
          })}

          {page.also.length > 0 && (
            <section
              className="card stack"
              aria-label={`Also written on ${name}`}
            >
              <h2
                style={{ fontSize: "1.15rem" }}
              >{`Also written on ${name}`}</h2>
              {page.also.map((e) => (
                <div key={e.id} className="sj-item">
                  <p className="soft sj-date">
                    {`${e.context?.ref ?? ""}, ${formatDate(e.createdAt)}`}
                  </p>
                  <EntryBody body={e.body} />
                </div>
              ))}
            </section>
          )}
        </>
      )}
      {ayahCount > 0 && (
        <SurahReflection
          key={surah}
          surah={surahNumber}
          ayahCount={ayahCount}
          onSaved={() => setEntries(getEntries())}
        />
      )}
    </div>
  );
}

export default SurahJournalPage;
