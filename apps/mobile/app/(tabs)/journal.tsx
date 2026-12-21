import {
  loadAyahsByKeys,
  loadSessions,
  loadSurahs,
} from "@mindfulverse/core/data";
import { deleteEntry, getEntries } from "@mindfulverse/core/journal";
import { buildJournalText, toSections } from "@mindfulverse/core/journalExport";
import { groupEntries } from "@mindfulverse/core/journalGroups";
import type { JournalGroup } from "@mindfulverse/core/journalGroups";
import { latestSurahTadabbur, surahMarks } from "@mindfulverse/core/progress";
import type { SurahMark } from "@mindfulverse/core/progress";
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

import { withMark } from "../../src/components/Home/leadModel";
import { EntryCard } from "../../src/components/Journal/EntryCard";
import {
  exportVerseKeys,
  groupTitle,
} from "../../src/components/Journal/journalText";
import { wordAtEdge } from "../../src/components/Tadabbur/layout";
import { fonts, space, useTheme } from "../../src/theme";
import {
  Button,
  LinkPressable,
  Screen,
  SettingGroup,
  SettingRow,
  Star,
  StarPattern,
  surahTone,
  Text,
} from "../../src/ui";
import { ChevronIcon, HeartIcon, TadabburIcon } from "../../src/ui/icons";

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

const GROUP_STAR = 52;

/** A group's name and count. A surah's star shows how far it has been
 *  pondered, and its name opens its page. */
function GroupHead({
  group,
  title,
  mark,
}: {
  group: JournalGroup;
  title: string;
  mark: SurahMark | undefined;
}) {
  const { colors } = useTheme();
  const n = group.entries.length;
  const params = { surah: String(group.surah) };
  const count = n === 1 ? "1 reflection" : `${n} reflections`;
  const press = ({ pressed }: { pressed: boolean }) => ({
    justifyContent: "center" as const,
    minHeight: 44,
    opacity: pressed ? 0.6 : 1,
  });
  const about = (
    <>
      {group.surah ? (
        <Star label={group.surah} size={GROUP_STAR} tone={surahTone(mark)} />
      ) : (
        <StarPattern columns={1} pitch={GROUP_STAR} rows={1} />
      )}
      <View style={{ flexShrink: 1 }}>
        <View style={{ alignItems: "center", flexDirection: "row", gap: 6 }}>
          <Text
            variant="h2"
            style={{ flexShrink: 1, fontSize: 20, lineHeight: 26 }}
          >
            {title}
          </Text>
          {group.surah ? (
            <ChevronIcon color={colors.inkFaint} size={16} />
          ) : null}
        </View>
        <Text variant="muted" style={{ fontSize: 14.5, lineHeight: 21 }}>
          {count}
        </Text>
      </View>
    </>
  );
  const row = {
    alignItems: "center",
    flexDirection: "row",
    flexGrow: 1,
    flexShrink: 1,
    gap: 14,
  } as const;
  return (
    <View
      style={{
        alignItems: "center",
        columnGap: space.md,
        flexDirection: "row",
        flexWrap: "wrap",
        marginBottom: 14,
        marginTop: space.lg,
      }}
    >
      {group.surah ? (
        <LinkPressable
          href={{ params, pathname: "/tadabbur/journal/[surah]" }}
          accessibilityLabel={withMark(`Your page on ${title}, ${count}`, mark)}
          style={({ pressed }) => [row, { opacity: pressed ? 0.6 : 1 }]}
        >
          {about}
        </LinkPressable>
      ) : (
        <View style={row}>{about}</View>
      )}
      {group.surah ? (
        <LinkPressable
          href={{ params, pathname: "/tadabbur/[surah]" }}
          accessibilityLabel={`Continue ${title}`}
          style={press}
        >
          <Text
            style={{
              color: colors.indigo,
              fontFamily: fonts.readMedium,
              fontSize: 16,
              lineHeight: 24,
            }}
          >
            Continue
          </Text>
        </LinkPressable>
      ) : null}
    </View>
  );
}

function RowSeparator() {
  return <View style={{ height: space.sm }} />;
}

export default function Journal() {
  const { colors } = useTheme();
  const { user, loading } = useAccount();
  const [entries, setEntries] = useState<JournalEntry[]>(getEntries);
  const [marks, setMarks] = useState(surahMarks);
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
      setMarks(surahMarks());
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
          setMarks(surahMarks());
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
        <Text
          variant="h1"
          maxFontSizeMultiplier={1.6}
          style={{ flexShrink: 1, fontSize: 30, lineHeight: 36 }}
        >
          Your reflections
        </Text>
        {entries.length > 0 ? (
          <Button
            kind="ghost"
            title={exporting ? "Preparing…" : "Share"}
            accessibilityLabel="Share your journal as text"
            accessibilityHint="Opens the share sheet with your journal as plain text"
            busy={exporting}
            style={wordAtEdge}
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
            <View
              style={{
                borderTopColor: colors.line,
                borderTopWidth: 1,
                marginTop: space.sm,
                paddingTop: 12,
              }}
            >
              <Text variant="muted" style={noteStyle}>
                {syncLine}
              </Text>
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) => {
          const { group, title } = section as Section;
          return (
            <GroupHead
              group={group}
              mark={group.surah ? marks.get(group.surah) : undefined}
              title={title}
            />
          );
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
