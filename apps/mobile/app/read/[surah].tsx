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
import { followScroll, partOf } from "@mindfulverse/core/recitationFollow";
import type { Span } from "@mindfulverse/core/recitationFollow";
import { countWords } from "@mindfulverse/core/similar";
import { TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import { tafsirGroups } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, SurahMeta, Theme } from "@mindfulverse/core/types";
// Surah reader — port of apps/web/src/pages/Surah.tsx.
// Translation view: one FlatList row per ayah. Reading view (Arabic only,
// flowing): rows are paragraphs of a few ayahs (src/components/Reader/chunks).
// Last-read follows the topmost visible row (web: IntersectionObserver;
// here: onViewableItemsChanged + the same 800 ms debounce).
import { router, Stack, useLocalSearchParams } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ActivityIndicator, FlatList, View } from "react-native";
import type {
  LayoutChangeEvent,
  ListRenderItem,
  ListViewToken,
  ViewProps,
} from "react-native";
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
import { TafsirRow } from "../../src/components/Reader/TafsirRow";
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
      kind: "chunk" | "tafsir";
      key: string;
      first: number;
      last: number;
      chunk: ReadingChunk;
    };

const FLASH_MS = 1600;
// Room under the last verse for the recitation dock, until it is measured.
const DOCK_ROOM = 120;
// Space kept clear above the recited verse or word.
const FOLLOW_TOP = 16;
// After the reader scrolls by hand, the recitation waits this long (or for
// the next verse) before following again.
const FOLLOW_PAUSE_MS = 4000;
// About one line of Arabic, the least a lit word is taken to cover.
const ARABIC_LINE = 48;
// The sheet slides away in about 300 ms.
const SHEET_CLOSE_MS = 350;
// RN 0.86 requires exactly one threshold; 1% keeps the old "any part visible" behaviour.
const VIEWABILITY = {
  itemVisiblePercentThreshold: 1,
  minimumViewTime: 100,
} as const;

const JUMP_STEP_MS = 60;
const MAX_JUMP_STEPS = 50;
// Past this many steps a jump takes half steps, so it can't swing to and fro.
const FULL_JUMP_STEPS = 6;

/** About where an unmeasured row starts, going by the nearest measured one. */
function estimateTop(
  rows: Row[],
  laid: ReadonlyMap<string, Span>,
  target: number,
  halfStep: boolean
): number | null {
  let nearest: { index: number; top: number } | null = null;
  let height = 0;
  let count = 0;
  for (const [index, row] of rows.entries()) {
    const span = laid.get(row.key);
    if (span) {
      height += span.bottom - span.top;
      count += 1;
      if (
        !nearest ||
        Math.abs(target - index) < Math.abs(target - nearest.index)
      ) {
        nearest = { index, top: span.top };
      }
    }
  }
  if (!nearest) {
    return null;
  }
  const away = (target - nearest.index) * (height / count);
  return nearest.top + (halfStep ? away / 2 : away);
}

// Each row's place in the list, so the recitation can follow inside a row.
const RowLayouts = createContext<(key: string, span: Span | null) => void>(
  () => {}
);

function RowCell({
  item,
  children,
  style,
  onLayout,
  onFocusCapture,
}: {
  item: Row;
  children?: React.ReactNode;
  style?: ViewProps["style"];
  onLayout?: (e: LayoutChangeEvent) => void;
  onFocusCapture?: ViewProps["onFocusCapture"];
}) {
  const record = useContext(RowLayouts);
  const { key } = item;
  useEffect(() => () => record(key, null), [record, key]);
  return (
    <View
      style={style}
      onFocusCapture={onFocusCapture}
      onLayout={(e) => {
        onLayout?.(e);
        const { height, y } = e.nativeEvent.layout;
        record(item.key, { bottom: y + height, top: y });
      }}
    >
      {children}
    </View>
  );
}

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
  // The Tafsir view waits for its text, so rows never grow under you.
  const { request: requestTafsir } = tafsir;
  const opening = view === "tafsir" && !tafsir.settled(surahNumber);
  useEffect(() => {
    if (status === "ready" && view === "tafsir") {
      requestTafsir(surahNumber);
    }
  }, [status, view, surahNumber, requestTafsir]);
  const groups = useMemo(
    () => tafsirGroups(index?.[String(surahNumber)] ?? [], ayahs),
    [index, ayahs, surahNumber]
  );
  const rows = useMemo<Row[]>(() => {
    if (view === "tafsir") {
      return opening
        ? []
        : groups.map((g) => {
            const key = g[0].verseKey;
            const first = g[0].ayah;
            const last = first + g.length - 1;
            return {
              chunk: { ayahs: g, first, key, last },
              first,
              key,
              kind: "tafsir",
              last,
            };
          });
    }
    return view === "reading"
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
        }));
  }, [view, opening, groups, chunks, ayahs]);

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

  // Where each row now in the list sits, the list's own height and scroll.
  const rowLayouts = useRef(new Map<string, Span>());
  const recordRow = useCallback((key: string, span: Span | null) => {
    if (span) {
      rowLayouts.current.set(key, span);
    } else {
      rowLayouts.current.delete(key);
    }
  }, []);
  const scrollY = useRef(0);
  const landedOn = useRef<number | null>(null);
  const jump = useRef(0);

  // Rows far down aren't measured until they are near the screen, and their
  // heights vary a lot. So step towards the row by the rows around us, and
  // stop once it is laid out and the list rests on it.
  const scrollToAyah = useCallback(
    (n: number, animated: boolean) => {
      jump.current += 1;
      const id = jump.current;
      landedOn.current = n;
      const i = rowIndexFor(rowsRef.current, n);
      const target = rowsRef.current[i];
      if (!target) {
        return;
      }
      const near = rowLayouts.current.get(target.key);
      if (near && animated) {
        listRef.current?.scrollToOffset({ animated, offset: near.top });
        return;
      }
      let before: string | null = null;
      const step = (tries: number) => {
        if (id !== jump.current || tries > MAX_JUMP_STEPS) {
          return;
        }
        const laid = rowLayouts.current.get(target.key);
        const offset =
          laid?.top ??
          estimateTop(
            rowsRef.current,
            rowLayouts.current,
            i,
            tries > FULL_JUMP_STEPS
          );
        const now = `${laid?.top}:${scrollY.current}`;
        if (laid && now === before) {
          return;
        }
        before = now;
        if (offset !== null) {
          listRef.current?.scrollToOffset({
            animated: false,
            offset: Math.max(0, offset),
          });
        }
        later(() => step(tries + 1), JUMP_STEP_MS);
      };
      step(0);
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

  const jumpedTo = useRef<string | undefined>(undefined);
  // Deep link (?v=n): scroll there once the surah renders; it counts as read.
  useEffect(() => {
    if (status !== "ready" || opening || jumpedTo.current === v) {
      return;
    }
    jumpedTo.current = v;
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
    opening,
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

  // Where the Arabic sits in each row, the list's height and the dock's:
  // enough to keep the recitation in the band between.
  const arabicLayouts = useRef(new Map<string, Span>());
  const recordArabic = useCallback(
    (key: string, top: number, bottom: number) => {
      arabicLayouts.current.set(key, { bottom, top });
    },
    []
  );
  useEffect(() => {
    rowLayouts.current.clear();
    arabicLayouts.current.clear();
  }, [view, scale]);
  const listHeight = useRef(0);
  const [dockHeight, setDockHeight] = useState(DOCK_ROOM);
  const handScrollAt = useRef(0);
  const markHandScroll = useCallback(() => {
    handScrollAt.current = Date.now();
    jump.current += 1;
  }, []);
  useEffect(() => {
    handScrollAt.current = 0;
  }, [recitingAyah]);

  // Keep the verse being recited, or in a long verse the word, on screen and
  // clear of the dock, moving only when it leaves.
  const recitingWords = reciting?.words;
  useEffect(() => {
    if (recitingAyah === null) {
      return;
    }
    if (Date.now() - handScrollAt.current < FOLLOW_PAUSE_MS) {
      return;
    }
    const row = rowsRef.current[rowIndexFor(rowsRef.current, recitingAyah)];
    const laid = row ? rowLayouts.current.get(row.key) : undefined;
    if (!(row && laid && listHeight.current > 0)) {
      scrollToAyah(recitingAyah, !reduceMotion);
      return;
    }
    const onScreen = {
      bottom: laid.bottom - scrollY.current,
      top: laid.top - scrollY.current,
    };
    const count = wordCounts[recitingAyah - 1] ?? 0;
    const band = { bottom: listHeight.current - dockHeight, top: FOLLOW_TOP };
    let verse = onScreen;
    // A row that fits stays whole above the dock; a taller one follows the
    // word through its Arabic.
    const fits = onScreen.bottom - onScreen.top <= band.bottom - band.top;
    const arabic =
      row.kind === "tafsir" || (row.kind === "verse" && !fits)
        ? arabicLayouts.current.get(row.key)
        : undefined;
    if (arabic) {
      verse = {
        bottom: onScreen.top + arabic.bottom,
        top: onScreen.top + arabic.top,
      };
    }
    if (row.kind !== "verse") {
      const before = wordCounts
        .slice(row.first - 1, recitingAyah - 1)
        .reduce((sum, n) => sum + n, 0);
      const total = wordCounts
        .slice(row.first - 1, row.last)
        .reduce((sum, n) => sum + n, 0);
      verse = partOf(verse, before + 1, before + count, total);
    }
    const lit = recitingWords?.length ? Math.max(...recitingWords) : null;
    const word =
      lit === null ? null : partOf(verse, lit, lit, count, ARABIC_LINE * scale);
    const delta = followScroll(verse, word, band);
    if (delta !== 0) {
      listRef.current?.scrollToOffset({
        animated: !reduceMotion,
        offset: Math.max(0, scrollY.current + delta),
      });
    }
  }, [
    recitingAyah,
    recitingWords,
    reduceMotion,
    scrollToAyah,
    wordCounts,
    scale,
    dockHeight,
  ]);

  // Swapping views keeps your place (web re-runs the ?v= jump instead).
  const keepPlace = useRef<number | null>(null);
  const chooseView = useCallback((next: ReadView) => {
    // Keep the last place if the tafsir is still opening.
    const top = topmostRow(visibleRef.current);
    const n = landedOn.current;
    const stillThere = top && n !== null && n >= top.first && n <= top.last;
    keepPlace.current ??= stillThere ? n : topRef.current;
    setView(next);
    saveReadView(next);
  }, []);
  useEffect(() => {
    if (opening) {
      return;
    }
    const n = keepPlace.current;
    keepPlace.current = null;
    if (n !== null && n > 1) {
      later(() => scrollToAyah(n, false), 0);
    }
  }, [view, opening, later, scrollToAyah]);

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

  const tafsirText = tafsir.bySurah[surahNumber];
  const tafsirFailed = tafsir.failedFor(surahNumber);
  const renderItem = useCallback<ListRenderItem<Row>>(
    ({ item }) => {
      if (item.kind === "verse") {
        return (
          <VerseRow
            ayah={item.ayah}
            scale={scale}
            index={index}
            flash={flashKey === item.ayah.verseKey}
            onCommentary={setOpenAyah}
            reciting={recitingAyah === item.ayah.ayah ? reciting?.words : null}
            onListen={canListen ? recitation.play : undefined}
            onArabicLayout={recordArabic}
          />
        );
      }
      const within = (n: number) => n >= item.first && n <= item.last;
      const paragraph = {
        activeAyah:
          activeAyah !== null && within(activeAyah) ? activeAyah : null,
        chunk: item.chunk,
        onSelect: setSelected,
        reciting: reciting && within(reciting.ayah) ? reciting : null,
        scale,
      };
      return item.kind === "tafsir" ? (
        <TafsirRow
          {...paragraph}
          text={tafsirText?.[String(item.first)] ?? null}
          onArabicLayout={recordArabic}
        />
      ) : (
        <ReadingParagraph {...paragraph} />
      );
    },
    [
      scale,
      index,
      flashKey,
      activeAyah,
      recitingAyah,
      reciting,
      canListen,
      recitation.play,
      recordArabic,
      tafsirText,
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
        {view === "tafsir" && tafsirFailed ? (
          <View style={{ alignItems: "flex-start", gap: space.sm }}>
            <Text variant="muted">The commentary couldn’t be loaded.</Text>
            <ActionLink
              title="Try again"
              onPress={() => requestTafsir(surahNumber)}
            />
          </View>
        ) : null}
        {showsBasmalah(surahNumber) ? (
          <View style={{ paddingTop: 6 }}>
            <DyeRule />
            <ArabicText
              scale={scale * (view === "translation" ? 1 : 1.7 / 1.9)}
              style={{ paddingBottom: 4, paddingTop: 10, textAlign: "center" }}
            >
              {BASMALAH}
            </ArabicText>
          </View>
        ) : null}
      </View>
    ),
    [
      meta,
      surahNumber,
      scale,
      view,
      chooseView,
      allSurahs.length,
      tafsirFailed,
      requestTafsir,
    ]
  );

  const empty =
    view === "tafsir" ? (
      <Text variant="muted" accessibilityLiveRegion="polite">
        {opening
          ? "Opening the tafsir…"
          : "The commentary isn’t available right now."}
      </Text>
    ) : undefined;

  const nextSurah = useMemo(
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

  const footer = (
    <>
      {view === "tafsir" && tafsirText ? (
        <Text variant="muted" style={{ fontSize: 13.5, lineHeight: 20 }}>
          {TAFSIR_CREDIT}
        </Text>
      ) : null}
      {nextSurah}
    </>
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
        <RowLayouts.Provider value={recordRow}>
          <FlatList
            // Remount per view: rows change type and height entirely.
            key={view}
            ref={listRef}
            data={rows}
            keyExtractor={(r) => r.key}
            renderItem={renderItem}
            ListHeaderComponent={header}
            ListEmptyComponent={empty}
            ListFooterComponent={footer}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={VIEWABILITY}
            initialNumToRender={view === "translation" ? 5 : 4}
            maxToRenderPerBatch={6}
            updateCellsBatchingPeriod={40}
            windowSize={9}
            keyboardShouldPersistTaps="handled"
            CellRendererComponent={RowCell}
            onLayout={(e) => {
              listHeight.current = e.nativeEvent.layout.height;
            }}
            onScroll={(e) => {
              scrollY.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={32}
            onScrollBeginDrag={markHandScroll}
            onScrollEndDrag={markHandScroll}
            onMomentumScrollEnd={(e) => {
              scrollY.current = e.nativeEvent.contentOffset.y;
            }}
            contentContainerStyle={{
              paddingBottom:
                space.xxl + (canListen ? dockHeight : insets.bottom),
              paddingHorizontal: space.lg,
            }}
          />
        </RowLayouts.Provider>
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
          onHeight={setDockHeight}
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
