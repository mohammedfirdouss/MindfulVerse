import {
  loadAyahsByKeys,
  loadSessions,
  loadSurahs,
  parseVerseKey,
} from "@mindfulverse/core/data";
import { getEntries, deleteEntry } from "@mindfulverse/core/journal";
import {
  buildJournalText,
  formatDate,
  toSections,
  VERSE_KEY_RE,
} from "@mindfulverse/core/journalExport";
import type { ExportInput } from "@mindfulverse/core/journalExport";
import { groupEntries } from "@mindfulverse/core/journalGroups";
import type { JournalGroup } from "@mindfulverse/core/journalGroups";
import { latestSurahTadabbur, surahMarks } from "@mindfulverse/core/progress";
import type { SurahMark } from "@mindfulverse/core/progress";
import {
  feelingOnlyDraft,
  shownPrompt,
} from "@mindfulverse/core/reflectionView";
import { useAccount } from "@mindfulverse/core/sync/auth";
import {
  backupNeedsAttention,
  getSyncStatus,
  onSyncStatus,
  statusLabel,
} from "@mindfulverse/core/sync/engine";
import type { SyncStatus } from "@mindfulverse/core/sync/engine";
import type { Ayah, JournalEntry } from "@mindfulverse/core/types";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { HeartIcon, TadabburIcon } from "../components/Adire";
import DownloadMenu from "../components/DownloadMenu";
import type { DownloadKind } from "../components/DownloadMenu";
import EntryBody from "../components/EntryBody";
import { SettingRow } from "../components/SettingRow";
import { StarMark, surahTone } from "../components/Star";
import { makeJournalPdf } from "../lib/makePdf";
import { saveFile } from "../lib/saveFile";

import "../components/line-rows.css";
import "./surah-journal.css";

const MARK_TEXT: Record<SurahMark, string> = {
  current: ", the surah you’re on",
  done: ", surah finished",
  started: ", surah begun",
};

/** Nothing written yet: what the journal is for, and two ways to begin. */
function EmptyJournal() {
  const deeper = latestSurahTadabbur();
  return (
    <>
      <p className="soft journal-empty">
        When a verse stops you, write it down. It will be kept here.
      </p>
      <div className="line-rows">
        <SettingRow
          icon={<HeartIcon />}
          title="Reflect on today’s verse"
          to="/checkin"
        />
        {deeper ? (
          <SettingRow
            icon={<TadabburIcon />}
            title="Carry on with your surah"
            to={`/tadabbur/${deeper.surah}?v=${deeper.ayah}`}
          />
        ) : (
          <SettingRow
            icon={<TadabburIcon />}
            title="Ponder a surah"
            to="/sessions"
          />
        )}
      </div>
    </>
  );
}

/** The verse a reflection was written about; tapping it opens the reader. */
function EntryVerse({ verseKey }: { verseKey: string }) {
  const [ayah, setAyah] = useState<Ayah | null>(null);

  useEffect(() => {
    let alive = true;
    loadAyahsByKeys([verseKey])
      .then((a) => alive && setAyah(a[0] ?? null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [verseKey]);

  if (!ayah) {
    return null;
  }
  const { surah, ayah: n } = parseVerseKey(verseKey);
  return (
    <Link to={`/read/${surah}?v=${n}`} className="entry-verse">
      <span className="arabic" lang="ar" dir="rtl">
        {ayah.arabic}
      </span>
      <span className="translation">{ayah.translation}</span>
    </Link>
  );
}

function EntryCard({
  entry,
  sessionTitles,
  onDelete,
}: {
  entry: JournalEntry;
  sessionTitles: Map<string, string>;
  onDelete: (id: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const verseRef =
    (entry.context?.kind === "checkin" || entry.context?.kind === "tadabbur") &&
    entry.context.ref &&
    VERSE_KEY_RE.test(entry.context.ref)
      ? entry.context.ref
      : null;
  const sessionRef =
    entry.context?.kind === "session" && entry.context.ref
      ? entry.context.ref
      : null;
  const prompt = shownPrompt(entry);
  // Only feelings so far: the verse leads, with a way to say more.
  const addWordsTo =
    verseRef && feelingOnlyDraft(entry) ? parseVerseKey(verseRef) : null;
  return (
    <article className="jr-entry">
      <div className="jr-entry-head">
        {verseRef && <StarMark n={parseVerseKey(verseRef).ayah} size={38} />}
        <span className="muted">{formatDate(entry.createdAt)}</span>
        {verseRef && <span className="jr-ref">{verseRef}</span>}
      </div>
      {sessionRef && (
        <Link to={`/sessions/${sessionRef}`} className="link-btn jr-session">
          From the session “{sessionTitles.get(sessionRef) ?? sessionRef}”
        </Link>
      )}
      {prompt && <p className="muted jr-prompt">{prompt}</p>}
      {verseRef && addWordsTo && <EntryVerse verseKey={verseRef} />}
      <EntryBody body={entry.body} />
      {verseRef && !addWordsTo && <EntryVerse verseKey={verseRef} />}
      <div className="jr-actions">
        {addWordsTo && !confirming && (
          <Link
            to={`/tadabbur/${addWordsTo.surah}?v=${addWordsTo.ayah}&edit=${encodeURIComponent(entry.id)}`}
            className="link-btn jr-add"
          >
            Add a few words
          </Link>
        )}
        {confirming ? (
          <>
            <span className="soft">Delete this reflection?</span>
            <button
              type="button"
              className="delete-quiet"
              onClick={() => onDelete(entry.id)}
            >
              Yes, delete
            </button>
            <button
              type="button"
              className="link-btn"
              onClick={() => setConfirming(false)}
            >
              Keep
            </button>
          </>
        ) : (
          <button
            type="button"
            className="delete-quiet"
            onClick={() => setConfirming(true)}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}

function groupTitle(
  g: JournalGroup,
  surahNames: Map<number, string>,
  sessionTitles: Map<string, string>
): string {
  if (g.surah) {
    return surahNames.get(g.surah) ?? `Surah ${g.surah}`;
  }
  if (g.sessionId) {
    return sessionTitles.get(g.sessionId) ?? g.sessionId;
  }
  return "Other reflections";
}

export default function Journal() {
  const { user, loading } = useAccount();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [sessionTitles, setSessionTitles] = useState<Map<string, string>>(
    new Map()
  );
  const [surahNames, setSurahNames] = useState<Map<number, string>>(new Map());
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus());

  useEffect(() => {
    document.title = "Journal | MindfulVerse";
  }, []);

  useEffect(() => {
    setEntries(getEntries());
    loadSessions()
      .then((list) =>
        setSessionTitles(new Map(list.map((s) => [s.id, s.title])))
      )
      .catch(() => {});
    loadSurahs()
      .then((list) =>
        setSurahNames(new Map(list.map((s) => [s.number, s.name])))
      )
      .catch(() => {});
  }, []);

  // A sync can pull entries from the account after this page mounted (a new
  // device, a cold open straight to /journal) — show them when it lands.
  useEffect(
    () =>
      onSyncStatus((s) => {
        setStatus(s);
        if (s === "synced") {
          setEntries(getEntries());
        }
      }),
    []
  );

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const groups = groupEntries(entries);
  const marks = surahMarks();
  const syncLabel = statusLabel(status);

  function remove(id: string) {
    deleteEntry(id);
    setEntries(getEntries());
  }

  async function exportInput(): Promise<ExportInput> {
    const keys = [
      ...new Set(
        entries
          .map((e) => e.context?.ref)
          .filter((r): r is string => !!r && VERSE_KEY_RE.test(r))
      ),
    ];
    const ayahs = await loadAyahsByKeys(keys).catch(() => [] as Ayah[]);
    const verses = new Map(ayahs.map((a) => [a.verseKey, a]));
    return {
      sections: toSections(
        groups,
        (g) => groupTitle(g, surahNames, sessionTitles),
        surahNames,
        verses
      ),
    };
  }

  async function download(kind: DownloadKind) {
    if (exporting) {
      return;
    }
    setExporting(true);
    setExportError(null);
    try {
      const input = await exportInput();
      if (kind === "pdf") {
        const bytes = await makeJournalPdf(input);
        await saveFile(
          bytes as BlobPart,
          "mindfulverse-journal.pdf",
          "application/pdf"
        );
      } else {
        await saveFile(
          buildJournalText(input),
          "mindfulverse-journal.txt",
          "text/plain"
        );
      }
    } catch {
      setExportError(
        kind === "pdf"
          ? "Couldn’t make the PDF. Try plain text."
          : "Couldn’t save the file. Try again."
      );
    } finally {
      setExporting(false);
    }
  }

  const syncLine =
    user && syncLabel !== "" && entries.length > 0 ? syncLabel : null;
  const syncProblem = backupNeedsAttention(status);

  return (
    <div className="stack journal-page">
      <header className="journal-head">
        <h1>Your reflections</h1>
        {entries.length > 0 && (
          <DownloadMenu
            busy={exporting}
            onPick={(kind) => void download(kind)}
          />
        )}
      </header>
      {exportError && (
        <p className="form-error" role="alert">
          {exportError}
        </p>
      )}
      {syncLine && syncProblem && (
        <p className="soft journal-note" role="status">
          {syncLine}
        </p>
      )}
      {!loading && !user && entries.length >= 3 && (
        <p className="soft journal-note">
          Entries live only on this device. <Link to="/account">Sign in</Link>{" "}
          to back them up.
        </p>
      )}

      {entries.length === 0 && <EmptyJournal />}

      {groups.map((g) => {
        const title = groupTitle(g, surahNames, sessionTitles);
        const mark = g.surah ? marks.get(g.surah) : undefined;
        return (
          <section
            key={g.key}
            className="stack journal-group"
            aria-label={title}
          >
            <header className="journal-group-head">
              <StarMark
                n={g.surah ?? ""}
                tone={g.surah ? surahTone(mark) : "plain"}
                size={52}
              />
              <div className="journal-group-name">
                <h2>
                  {g.surah ? (
                    <Link
                      to={`/tadabbur/${g.surah}/journal`}
                      aria-label={`Your page on ${title}`}
                    >
                      {title}
                    </Link>
                  ) : (
                    title
                  )}
                </h2>
                <p className="muted">
                  {g.entries.length === 1
                    ? "1 reflection"
                    : `${g.entries.length} reflections`}
                  {mark && <span className="sr-only">{MARK_TEXT[mark]}</span>}
                </p>
              </div>
              {g.surah && (
                <Link
                  to={`/tadabbur/${g.surah}`}
                  className="link-btn"
                  aria-label={`Continue ${title}`}
                >
                  Continue
                </Link>
              )}
            </header>
            {g.entries.map((e) => (
              <EntryCard
                key={e.id}
                entry={e}
                sessionTitles={sessionTitles}
                onDelete={remove}
              />
            ))}
          </section>
        );
      })}

      {syncLine && !syncProblem && (
        <p className="muted journal-note">{syncLine}</p>
      )}
    </div>
  );
}
