import {
  loadAyahsByKeys,
  loadSessions,
  loadSurahs,
} from "@mindfulverse/core/data";
import { deleteEntry, getEntries } from "@mindfulverse/core/journal";
import { buildJournalText, toSections } from "@mindfulverse/core/journalExport";
import { groupEntries } from "@mindfulverse/core/journalGroups";
import type { JournalGroup } from "@mindfulverse/core/journalGroups";
import { latestSurahTadabbur } from "@mindfulverse/core/progress";
import { useAccount } from "@mindfulverse/core/sync/auth";
import {
  backupNeedsAttention,
  getSyncStatus,
  onSyncStatus,
  statusLabel,
} from "@mindfulverse/core/sync/engine";
import type { SyncStatus } from "@mindfulverse/core/sync/engine";
import type { Ayah, JournalEntry } from "@mindfulverse/core/types";
// Journal (web: apps/web/src/pages/Journal.tsx): reflections grouped by what
// they were written about, newest group first; delete; share as plain text.
// PDF export is deferred on native.
import { Link, router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SectionList, Share, View } from "react-native";

import { EntryCard } from "../../src/components/Journal/EntryCard";
import {
  exportVerseKeys,
  groupTitle,
} from "../../src/components/Journal/journalText";
import { space, useTheme } from "../../src/theme";
import {
  Button,
  LinkPressable,
  Screen,
  SettingGroup,
  SettingRow,
  Text,
} from "../../src/ui";
import { HeartIcon, TadabburIcon } from "../../src/ui/icons";

/** Nothing written yet: what the journal is for, and two ways to begin:
 *  today's verse, or the surah they were pondering (a fresh one if none). */
function EmptyJournal() {
  const deeper = latestSurahTadabbur();
  return (
    <View style={{ gap: space.md }}>
      <Text variant="soft">
        When a verse stops you, write it down. It will be kept here.
      </Text>
      <SettingGroup>
        <SettingRow
          icon={HeartIcon}
          title="Reflect on today’s verse"
          onPress={() => router.push("/checkin")}
        />
        <SettingRow
          icon={TadabburIcon}
          title={deeper ? "Carry on with your surah" : "Ponder a surah"}
          hint={
            deeper
              ? "Opens the surah you were pondering, at your verse"
              : "Opens the list of surahs to ponder"
          }
          onPress={() =>
            deeper
              ? router.push({
                  params: {
                    surah: String(deeper.surah),
                    v: String(deeper.ayah),
                  },
                  pathname: "/tadabbur/[surah]",
                })
              : router.push("/tadabbur")
          }
        />
      </SettingGroup>
    </View>
  );
}

interface Section {
  group: JournalGroup;
  title: string;
  data: JournalEntry[];
}

/** A group's name and count. A surah's name opens its page, with one link to
 *  carry on with its tadabbur. */
function GroupHead({ group, title }: { group: JournalGroup; title: string }) {
  const { colors } = useTheme();
  const n = group.entries.length;
  const params = { surah: String(group.surah) };
  const press = ({ pressed }: { pressed: boolean }) => ({
    justifyContent: "center" as const,
    minHeight: 44,
    opacity: pressed ? 0.6 : 1,
  });
  const name = (
    <Text
      variant="h2"
      style={{
        fontSize: 20,
        lineHeight: 28,
        textDecorationLine: group.surah ? "underline" : "none",
      }}
    >
      {title}
    </Text>
  );
  return (
    <View
      style={{
        alignItems: "flex-start",
        columnGap: space.md,
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: space.sm + 4,
        marginTop: space.lg,
      }}
    >
      <View style={{ flexShrink: 1 }}>
        {group.surah ? (
          <LinkPressable
            href={{ params, pathname: "/tadabbur/journal/[surah]" }}
            accessibilityLabel={`Your page on ${title}`}
            style={press}
          >
            {name}
          </LinkPressable>
        ) : (
          name
        )}
        <Text variant="muted" style={{ fontSize: 14.5, lineHeight: 22 }}>
          {n === 1 ? "1 reflection" : `${n} reflections`}
        </Text>
      </View>
      {group.surah ? (
        <LinkPressable
          href={{ params, pathname: "/tadabbur/[surah]" }}
          accessibilityLabel={`Continue ${title}`}
          style={press}
        >
          <Text style={{ color: colors.indigo, fontSize: 16, lineHeight: 24 }}>
            Continue
          </Text>
        </LinkPressable>
      ) : null}
    </View>
  );
}

function RowSeparator() {
  return <View style={{ height: space.md }} />;
}

export default function Journal() {
  const { colors } = useTheme();
  const { user, loading } = useAccount();
  const [entries, setEntries] = useState<JournalEntry[]>(getEntries);
  const [sessionTitles, setSessionTitles] = useState<Map<string, string>>(
    new Map()
  );
  const [surahNames, setSurahNames] = useState<Map<number, string>>(new Map());
  const [verses, setVerses] = useState<Map<string, Ayah>>(new Map());
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus());
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Nothing is reactive: re-read whenever the tab regains focus (a check-in or
  // tadabbur just saved, or an entry was deleted elsewhere).
  useFocusEffect(
    useCallback(() => {
      setEntries(getEntries());
    }, [])
  );

  useEffect(() => {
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

  // A sync can pull entries from the account after this screen mounted (a new
  // device, a cold open straight to the journal) — show them when it lands.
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

  // The verses entries were written about, loaded once per set of keys (core
  // caches each surah file). A missing verse just isn't shown, as on web.
  const verseKeys = useMemo(
    () => exportVerseKeys(entries).sort().join(","),
    [entries]
  );
  useEffect(() => {
    if (!verseKeys) {
      return;
    }
    let alive = true;
    loadAyahsByKeys(verseKeys.split(","))
      .then(
        (list) => alive && setVerses(new Map(list.map((a) => [a.verseKey, a])))
      )
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [verseKeys]);

  const groups = useMemo(() => groupEntries(entries), [entries]);
  const titleFor = useCallback(
    (g: JournalGroup) => groupTitle(g, surahNames, sessionTitles),
    [surahNames, sessionTitles]
  );
  const sections: Section[] = useMemo(
    () =>
      groups.map((g) => ({ data: g.entries, group: g, title: titleFor(g) })),
    [groups, titleFor]
  );

  const remove = useCallback((id: string) => {
    deleteEntry(id);
    setEntries(getEntries());
  }, []);

  async function shareText() {
    if (exporting) {
      return;
    }
    setExporting(true);
    setExportError(null);
    try {
      const ayahs = await loadAyahsByKeys(exportVerseKeys(entries)).catch(
        () => [] as Ayah[]
      );
      const text = buildJournalText({
        sections: toSections(
          groups,
          titleFor,
          surahNames,
          new Map(ayahs.map((a) => [a.verseKey, a]))
        ),
      });
      await Share.share({
        message: text,
        title: "MindfulVerse | Your reflections",
      });
    } catch {
      setExportError("Couldn’t share your journal. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  const syncLine =
    user && entries.length > 0 && statusLabel(status) !== ""
      ? statusLabel(status)
      : null;
  const syncProblem = backupNeedsAttention(status);
  const noteStyle = { fontSize: 15.6, lineHeight: 24 };

  const header = (
    <View style={{ gap: space.sm, marginBottom: space.sm }}>
      <View
        style={{
          alignItems: "center",
          columnGap: space.md,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <Text variant="h1">Your reflections</Text>
        {entries.length > 0 ? (
          <Button
            kind="ghost"
            title={exporting ? "Preparing…" : "Share"}
            accessibilityLabel="Share your journal as text"
            accessibilityHint="Opens the share sheet with your journal as plain text"
            busy={exporting}
            onPress={() => void shareText()}
          />
        ) : null}
      </View>
      {exportError ? (
        <Text
          style={{ color: colors.kola }}
          accessibilityLiveRegion="assertive"
        >
          {exportError}
        </Text>
      ) : null}
      {syncLine && syncProblem ? (
        <Text variant="soft" style={noteStyle} accessibilityLiveRegion="polite">
          {syncLine}
        </Text>
      ) : null}
      {!loading && !user && entries.length >= 3 ? (
        <Text variant="soft" style={noteStyle}>
          Entries live only on this device.{" "}
          <Link href="/account" style={{ color: colors.indigo }}>
            Sign in
          </Link>{" "}
          to back them up.
        </Text>
      ) : null}
    </View>
  );

  return (
    <Screen
      scroll={false}
      contentStyle={{ paddingBottom: 0, paddingHorizontal: 0 }}
    >
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{
          paddingBottom: space.xxl,
          paddingHorizontal: space.lg,
        }}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyJournal />}
        ListFooterComponent={
          syncLine && !syncProblem ? (
            <Text variant="muted" style={{ marginTop: space.lg }}>
              {syncLine}
            </Text>
          ) : undefined
        }
        renderSectionHeader={({ section }) => {
          const { group, title } = section as Section;
          return <GroupHead group={group} title={title} />;
        }}
        ItemSeparatorComponent={RowSeparator}
        renderItem={({ item }) => (
          <EntryCard
            entry={item}
            verses={verses}
            sessionTitles={sessionTitles}
            onDelete={remove}
          />
        )}
      />
    </Screen>
  );
}
