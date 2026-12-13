import {
  loadSurahAyahs,
  loadSurahs,
  loadTafsirIndex,
  loadThemes,
} from "@mindfulverse/core/data";
import { recordLastRead } from "@mindfulverse/core/progress";
import {
  getReadView,
  getSizeKey,
  saveReadView,
  saveSizeKey,
  scaleFor,
} from "@mindfulverse/core/readingPrefs";
import type { ReadView } from "@mindfulverse/core/readingPrefs";
import { countWords } from "@mindfulverse/core/similar";
import type { Ayah, SurahMeta, Theme } from "@mindfulverse/core/types";
// Surah reader — port of apps/web/src/pages/Surah.tsx.
// Translation view: one FlatList row per ayah. Reading view (Arabic only,
// flowing): rows are paragraphs of a few ayahs (src/components/Reader/chunks).
// Last-read follows the topmost visible row (web: IntersectionObserver;
// here: onViewableItemsChanged + the same 800 ms debounce).
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";
import type { ListRenderItem, ListViewToken } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionLink } from "../../src/components/Reader/ActionLink";
import { chunkAyahs, rowIndexFor } from "../../src/components/Reader/chunks";
import type { ReadingChunk } from "../../src/components/Reader/chunks";
import {
  BASMALAH,
  parseVerseParam,
  showsBasmalah,
} from "../../src/components/Reader/commentary";
import type { TafsirIndex } from "../../src/components/Reader/commentary";
import { ContentsSheet } from "../../src/components/Reader/ContentsSheet";
import type { ContentsTarget } from "../../src/components/Reader/ContentsSheet";
import {
  createLastReadScheduler,
  topmostRow,
} from "../../src/components/Reader/lastRead";
import {
  JumpSheet,
  ReaderToolbar,
  ReadingSettingsSheet,
} from "../../src/components/Reader/ReaderTools";
import type { ReaderPanel } from "../../src/components/Reader/ReaderTools";
import { ReadingParagraph } from "../../src/components/Reader/ReadingParagraph";
import { RecitationDock } from "../../src/components/Reader/RecitationDock";
import {
  CommentarySheet,
  VerseSheet,
} from "../../src/components/Reader/Sheets";
import { TitlePlate } from "../../src/components/Reader/TitlePlate";
import {
  RECITATION_URL,
  useRecitation,
} from "../../src/components/Reader/useRecitation";
import { useTafsir } from "../../src/components/Reader/useTafsir";
import { VerseRow } from "../../src/components/Reader/VerseRow";
import { space, useTheme } from "../../src/theme";
import { ArabicText, Button, Card, DyeRule, Text } from "../../src/ui";
import { useReducedMotion } from "../../src/ui/FadeRise";

type Status = "loading" | "ready" | "error";

type Row =
  | { kind: "verse"; key: string; first: number; last: number; ayah: Ayah }
  | {
      kind: "chunk";
      key: string;
      first: number;
      last: number;
      chunk: ReadingChunk;
    };

const FLASH_MS = 1600;
// Room under the last verse for the recitation dock.
const DOCK_ROOM = 120;
// The sheet slides away in about 300 ms.
const SHEET_CLOSE_MS = 350;
// RN 0.86 requires exactly one threshold; 1% keeps the old "any part visible" behaviour.
const VIEWABILITY = {
  itemVisiblePercentThreshold: 1,
  minimumViewTime: 100,
} as const;

// Keyed on the surah (as web) so "Next surah" or a new deep link starts from
// clean state; an in-flight load can't land on the wrong surah.
export default function SurahRoute() {
  const { surah } = useLocalSearchParams<{ surah: string }>();
  return <SurahReader key={surah} surah={surah} />;
}

function SurahReader({ surah }: { surah: string }) {
  const { v } = useLocalSearchParams<{ v?: string }>();
  const surahNumber = Number(surah);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [index, setIndex] = useState<TafsirIndex | null>(null);
  const [meta, setMeta] = useState<SurahMeta | undefined>(undefined);
  const [status, setStatus] = useState<Status>("loading");
  const [view, setView] = useState<ReadView>(getReadView);
  const [sizeKey, setSizeKey] = useState<string>(getSizeKey);
  const [openAyah, setOpenAyah] = useState<Ayah | null>(null);
  const [selected, setSelected] = useState<Ayah | null>(null);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [panel, setPanel] = useState<ReaderPanel>(null);
  // Titled passages (for Contents) are a help, never a blocker.
  const [allSurahs, setAllSurahs] = useState<SurahMeta[]>([]);
  const [allThemes, setAllThemes] = useState<Theme[]>([]);
  const tafsir = useTafsir();
  const scale = scaleFor(sizeKey);
  const canListen = RECITATION_URL !== null;
  const wordCounts = useMemo(
    () => ayahs.map((a) => countWords(a.arabic)),
    [ayahs]
  );
  const recitation = useRecitation(
    surahNumber,
    RECITATION_URL ?? "",
    meta?.name ?? `Surah ${surahNumber}`,
    wordCounts
  );
  const reciting = "ayah" in recitation.state ? recitation.state : null;
  const recitingAyah = reciting?.ayah ?? null;
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    if (
      !Number.isInteger(surahNumber) ||
      surahNumber < 1 ||
      surahNumber > 114
    ) {
      setStatus("error");
      return;
    }
    setStatus("loading");
    // Only the ~6 KB tafsir index loads here; commentary text loads on tap.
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
        if (active) {
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [surahNumber]);

  useEffect(() => {
    let active = true;
    loadThemes()
      .then((t) => {
        if (active) {
          setAllThemes(t);
        }
      })
      .catch(() => {
        // Contents still lists surahs; sections fall back to the whole surah.
      });
    return () => {
      active = false;
    };
  }, []);

  const chunks = useMemo(() => chunkAyahs(ayahs), [ayahs]);
  const rows = useMemo<Row[]>(
    () =>
      view === "reading"
        ? chunks.map((c) => ({
            chunk: c,
            first: c.first,
            key: c.key,
            kind: "chunk",
            last: c.last,
          }))
        : ayahs.map((a) => ({
            ayah: a,
            first: a.ayah,
            key: a.verseKey,
            kind: "verse",
            last: a.ayah,
          })),
    [view, chunks, ayahs]
  );

  const [scheduler] = useState(() =>
    createLastReadScheduler((a) => recordLastRead(surahNumber, a))
  );
  useEffect(() => () => scheduler.cancel(), [scheduler]);
  const topRef = useRef<number | null>(null);
  const visibleRef = useRef<Row[]>([]);
  // FlatList requires a stable callback; it only touches refs/stable values.
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
      const visible = viewableItems
        .filter((t) => t.isViewable && t.item)
        .map((t): Row => t.item);
      const top = topmostRow(visible);
      if (top !== null) {
        topRef.current = top.first;
      }
      visibleRef.current = visible;
      scheduler.update(visible);
    }
  ).current;

  const listRef = useRef<FlatList<Row>>(null);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const pending = useRef<{ index: number; tries: number } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      for (const t of timers.current) {
        clearTimeout(t);
      }
    },
    []
  );
  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(setTimeout(fn, ms));
  }, []);

  const scrollToAyah = useCallback((n: number, animated: boolean) => {
    const i = rowIndexFor(rowsRef.current, n);
    if (i < 0) {
      return;
    }
    pending.current = { index: i, tries: 0 };
    listRef.current?.scrollToIndex({ animated, index: i, viewPosition: 0 });
  }, []);

  // Rows far down (2:255) aren't measured yet: jump to an estimate so they
  // render, then retry the exact index.
  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      const p = pending.current;
      if (!p || p.tries >= 8) {
        return;
      }
      p.tries += 1;
      listRef.current?.scrollToOffset({
        animated: false,
        offset: info.averageItemLength * info.index,
      });
      later(
        () =>
          listRef.current?.scrollToIndex({
            animated: false,
            index: p.index,
            viewPosition: 0,
          }),
        60
      );
    },
    [later]
  );

  const flash = useCallback(
    (n: number) => {
      setFlashKey(`${surahNumber}:${n}`);
      later(() => setFlashKey(null), FLASH_MS);
    },
    [later, surahNumber]
  );

  // Deep link (?v=n): scroll there once the surah renders; it counts as read.
  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    const n = parseVerseParam(v, ayahs.length);
    if (n === null) {
      return;
    }
    later(() => scrollToAyah(n, false), 0);
    recordLastRead(surahNumber, n);
    scheduler.noteRecorded(n);
    flash(n);
  }, [
    status,
    v,
    ayahs.length,
    surahNumber,
    scrollToAyah,
    scheduler,
    flash,
    later,
  ]);

  const goToVerse = useCallback(
    (n: number) => {
      scrollToAyah(n, true);
      recordLastRead(surahNumber, n);
      scheduler.noteRecorded(n);
      flash(n);
    },
    [scrollToAyah, surahNumber, scheduler, flash]
  );

  // Keep the verse being recited on screen, moving only when it leaves.
  useEffect(() => {
    if (recitingAyah === null) {
      return;
    }
    // The lowest row on screen may be cut off, so it doesn't count.
    const onScreen = visibleRef.current;
    const lowest = Math.max(...onScreen.map((r) => r.first));
    const shown = onScreen.filter((r) => r.first !== lowest);
    if (shown.some((r) => recitingAyah >= r.first && recitingAyah <= r.last)) {
      return;
    }
    scrollToAyah(recitingAyah, !reduceMotion);
  }, [recitingAyah, reduceMotion, scrollToAyah]);

  // Swapping views keeps your place (web re-runs the ?v= jump instead).
  const keepPlace = useRef<number | null>(null);
  const chooseView = useCallback((next: ReadView) => {
    keepPlace.current = topRef.current;
    setView(next);
    saveReadView(next);
  }, []);
  useEffect(() => {
    const n = keepPlace.current;
    keepPlace.current = null;
    if (n !== null && n > 1) {
      later(() => scrollToAyah(n, false), 0);
    }
  }, [view, later, scrollToAyah]);

  const goFromContents = useCallback(
    (target: ContentsTarget) => {
      setPanel(null);
      if (target.kind === "intro") {
        router.push({
          params: { surah: String(target.surah) },
          pathname: "/tadabbur/[surah]",
        });
      } else if (target.surah === surahNumber) {
        // Jump once the sheet has closed: closing hands focus back to the
        // Contents link in the list header, which would scroll to the top.
        later(() => goToVerse(target.verse), SHEET_CLOSE_MS);
      } else {
        router.push({
          params: { surah: String(target.surah), v: String(target.verse) },
          pathname: "/read/[surah]",
        });
      }
    },
    [surahNumber, goToVerse, later]
  );

  const chooseSize = useCallback((k: string) => {
    setSizeKey(k);
    saveSizeKey(k);
  }, []);

  const activeKey = selected?.verseKey ?? flashKey;
  const activeAyah = activeKey ? Number(activeKey.split(":")[1]) : null;

  const renderItem = useCallback<ListRenderItem<Row>>(
    ({ item }) =>
      item.kind === "verse" ? (
        <VerseRow
          ayah={item.ayah}
          scale={scale}
          index={index}
          flash={flashKey === item.ayah.verseKey}
          onCommentary={setOpenAyah}
          reciting={recitingAyah === item.ayah.ayah ? reciting?.words : null}
          onListen={canListen ? recitation.play : undefined}
        />
      ) : (
        <ReadingParagraph
          chunk={item.chunk}
          scale={scale}
          activeAyah={
            activeAyah !== null &&
            activeAyah >= item.first &&
            activeAyah <= item.last
              ? activeAyah
              : null
          }
          reciting={
            reciting &&
            reciting.ayah >= item.first &&
            reciting.ayah <= item.last
              ? reciting
              : null
          }
          onSelect={setSelected}
        />
      ),
    [
      scale,
      index,
      flashKey,
      activeAyah,
      recitingAyah,
      reciting,
      canListen,
      recitation.play,
    ]
  );

  const header = useMemo(
    () => (
      <View style={{ paddingTop: space.md }}>
        <TitlePlate
          surah={surahNumber}
          name={meta?.name}
          ayahCount={meta?.ayahCount}
        />
        <ReaderToolbar onOpen={setPanel} view={view} onView={chooseView} />
        {allSurahs.length > 0 ? (
          <View style={{ alignItems: "flex-start", paddingVertical: 6 }}>
            <ActionLink
              title="Contents"
              accessibilityLabel="Contents: go to a surah or passage"
              onPress={() => setPanel("contents")}
            />
          </View>
        ) : null}
        {showsBasmalah(surahNumber) ? (
          <View style={{ paddingTop: 6 }}>
            <DyeRule />
            <ArabicText
              scale={scale * (view === "reading" ? 1.7 / 1.9 : 1)}
              style={{ paddingBottom: 4, paddingTop: 10, textAlign: "center" }}
            >
              {BASMALAH}
            </ArabicText>
          </View>
        ) : null}
      </View>
    ),
    [meta, surahNumber, scale, view, chooseView, allSurahs.length]
  );

  const footer = useMemo(
    () =>
      surahNumber < 114 ? (
        <View
          style={{ alignItems: "flex-start", paddingBottom: 8, paddingTop: 28 }}
        >
          <Button
            title="Next surah"
            kind="secondary"
            onPress={() =>
              router.replace({
                params: { surah: String(surahNumber + 1) },
                pathname: "/read/[surah]",
              })
            }
          />
        </View>
      ) : null,
    [surahNumber]
  );

  const title = meta
    ? meta.name
    : Number.isInteger(surahNumber)
      ? `Surah ${surahNumber}`
      : "Read";

  return (
    <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
      <Stack.Screen options={{ title }} />

      {status === "loading" ? (
        <View
          style={{
            alignItems: "center",
            flexDirection: "row",
            gap: space.sm,
            padding: space.lg,
          }}
        >
          <ActivityIndicator color={colors.indigo} />
          <Text variant="muted">Loading…</Text>
        </View>
      ) : null}

      {status === "error" ? (
        <View style={{ padding: space.lg }}>
          <Card>
            <Text variant="soft">
              This surah isn’t ready to read yet. Please check back soon.
            </Text>
          </Card>
        </View>
      ) : null}

      {status === "ready" ? (
        <FlatList
          // Remount per view: rows change type and height entirely.
          key={view}
          ref={listRef}
          data={rows}
          keyExtractor={(r) => r.key}
          renderItem={renderItem}
          ListHeaderComponent={header}
          ListFooterComponent={footer ?? undefined}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={VIEWABILITY}
          onScrollToIndexFailed={onScrollToIndexFailed}
          initialNumToRender={view === "reading" ? 4 : 5}
          maxToRenderPerBatch={6}
          updateCellsBatchingPeriod={40}
          windowSize={9}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingBottom:
              insets.bottom + space.xxl + (canListen ? DOCK_ROOM : 0),
            paddingHorizontal: space.lg,
          }}
        />
      ) : null}

      {openAyah ? (
        <CommentarySheet
          ayah={openAyah}
          index={index}
          tafsir={tafsir}
          onClose={() => setOpenAyah(null)}
        />
      ) : null}
      {selected ? (
        <VerseSheet
          ayah={selected}
          index={index}
          tafsir={tafsir}
          onClose={() => setSelected(null)}
          onListen={canListen ? recitation.play : undefined}
        />
      ) : null}
      {status === "ready" && canListen ? (
        <RecitationDock
          recitation={recitation}
          onListen={() => recitation.play(topRef.current ?? 1)}
        />
      ) : null}
      {panel === "display" ? (
        <ReadingSettingsSheet
          onClose={() => setPanel(null)}
          sizeKey={sizeKey}
          onSize={chooseSize}
        />
      ) : null}
      {panel === "contents" ? (
        <ContentsSheet
          surahs={allSurahs}
          themes={allThemes}
          current={surahNumber}
          onGo={goFromContents}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {panel === "jump" ? (
        <JumpSheet
          onClose={() => setPanel(null)}
          max={meta?.ayahCount ?? ayahs.length}
          onJump={(n) => {
            setPanel(null);
            goToVerse(n);
          }}
        />
      ) : null}
    </View>
  );
}
