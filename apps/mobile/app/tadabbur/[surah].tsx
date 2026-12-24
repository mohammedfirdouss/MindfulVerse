// Surah tadabbur: ponder a surah one verse at a time. Port of web's
// pages/SurahTadabbur.tsx (same flow, copy and progress).
//
// This is the reminder push target: data.url = "/tadabbur/{surah}?v={ayah}".
// On a cold start from a notification the params are there on first render;
// the surah loads async (loading state), then `?v=` jumps straight to that
// verse, exactly as web does. A later `?v=` change (a second tap while the
// screen is open) jumps again.
//
// Phases: -1 = about the surah, 0..count-1 = a verse, count = completion.
import {
  loadSurahAyahs,
  loadSurahInfo,
  loadSurahs,
  loadSurahTafsir,
  loadSurahTafsirIndexes,
} from "@mindfulverse/core/data";
import type { SurahTafsirIndexes } from "@mindfulverse/core/data";
import {
  readIntentionDraft,
  writeIntentionDraft,
} from "@mindfulverse/core/drafts";
import { getEntries } from "@mindfulverse/core/journal";
import {
  recordSurahTadabbur,
  surahResumeAyah,
} from "@mindfulverse/core/progress";
import { getSizeKey, scaleFor } from "@mindfulverse/core/readingPrefs";
import { EMPTY_REFLECTION } from "@mindfulverse/core/reflectionPrompts";
import type { ReflectionDraft } from "@mindfulverse/core/reflectionPrompts";
import { draftToAddWords } from "@mindfulverse/core/reflectionView";
import {
  loadTadabburDrafts,
  saveTadabburDraft,
} from "@mindfulverse/core/tadabburDrafts";
import { tafsirGroup } from "@mindfulverse/core/tafsirGroup";
import type {
  Ayah,
  SurahInfo,
  SurahMeta,
  SurahTafsir,
} from "@mindfulverse/core/types";
import {
  router,
  Stack,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  View,
} from "react-native";
import type {
  HostInstance,
  ScrollViewInstance,
  TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionLink } from "../../src/components/Reader/ActionLink";
import { FeelingCloud } from "../../src/components/Tadabbur/FeelingCloud";
import { InfoText } from "../../src/components/Tadabbur/InfoText";
import {
  currentIntention,
  hasSurahPage,
  surahPageHref,
  surahPageLabel,
} from "../../src/components/Tadabbur/intention";
import {
  IntentionField,
  IntentionQuote,
  keepIntention,
} from "../../src/components/Tadabbur/IntentionField";
import {
  actionRow,
  HEADING_MAX_SCALE,
  pageHeading,
  wordActions,
} from "../../src/components/Tadabbur/layout";
import {
  deepLinkPhase,
  parseSurahParam,
  resumeAyahFor,
  verseCount,
} from "../../src/components/Tadabbur/logic";
import { ReflectionArea } from "../../src/components/Tadabbur/ReflectionArea";
import { SurahInBrief } from "../../src/components/Tadabbur/SurahInBrief";
import { SurahOpening } from "../../src/components/Tadabbur/SurahOpening";
import { SurahReflection } from "../../src/components/Tadabbur/SurahReflection";
import { VerseCommentary } from "../../src/components/Tadabbur/VerseCommentary";
import { VersePicker } from "../../src/components/Tadabbur/VersePicker";
import { tickSelection } from "../../src/platform/haptics";
import { useShareVerse } from "../../src/share";
import { space, useTheme } from "../../src/theme";
import { ArabicText, Button, CartoucheButton, Star, Text } from "../../src/ui";
import { FadeRise, useReducedMotion } from "../../src/ui/FadeRise";

type LoadStatus = "loading" | "ready" | "error";

// Keyed on the surah so "Next surah" starts from clean state: no stale ayahs,
// in-flight tafsir or drafts carried over from the previous surah.
export default function Tadabbur() {
  const { surah } = useLocalSearchParams<{ surah: string; v?: string }>();
  return <TadabburPage key={String(surah)} />;
}

/** Leave the flow: back to wherever it was opened from, or Home when the
 *  screen is the stack root (opened straight from a notification). */
function leave() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}

function TadabburPage() {
  const params = useLocalSearchParams<{
    surah: string;
    v?: string;
    edit?: string;
  }>();
  const surahNumber = parseSurahParam(params.surah);
  const validSurah = surahNumber !== null;
  const n = surahNumber ?? 0;

  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const reduce = useReducedMotion();

  const [status, setStatus] = useState<LoadStatus>("loading");
  const [attempt, setAttempt] = useState(0);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [indexes, setIndexes] = useState<SurahTafsirIndexes>({
    ibnKathir: [],
    saadi: [],
  });
  const [meta, setMeta] = useState<SurahMeta | undefined>(undefined);
  const [info, setInfo] = useState<SurahInfo | null>(null);
  const [tafsir, setTafsir] = useState<SurahTafsir | null>(null);
  const [tafsirFailed, setTafsirFailed] = useState(false);
  const tafsirPromise = useRef<Promise<SurahTafsir> | null>(null);

  const [phase, setPhase] = useState(-1);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [arabicScale, setArabicScale] = useState(() => scaleFor(getSizeKey()));
  const [, setPageTick] = useState(0);
  const bumpPage = useCallback(() => setPageTick((t) => t + 1), []);

  // Drafts live in a ref (the inputs own their state; see ReflectionArea), so
  // typing never re-renders the verse. Every change is also persisted per
  // surah, so nothing typed is lost: no "leave without saving?" needed.
  const drafts = useRef<Record<string, ReflectionDraft> | null>(null);
  if (drafts.current === null) {
    drafts.current = validSurah ? loadTadabburDrafts(n) : {};
  }
  // "Add a few words" in the journal: open that reflection to add to, unless
  // there is already a draft on the verse.
  const editOpened = useRef(false);
  if (!editOpened.current) {
    editOpened.current = true;
    const verseKey = `${n}:${String(params.v ?? "")}`;
    const draft = draftToAddWords(getEntries(), params.edit, verseKey);
    if (draft && !drafts.current[verseKey]) {
      drafts.current[verseKey] = draft;
    }
  }
  const onDraft = useCallback(
    (verseKey: string, d: ReflectionDraft) => {
      if (drafts.current) {
        drafts.current[verseKey] = d;
      }
      saveTadabburDraft(n, verseKey, d);
    },
    [n]
  );

  // Re-read on every phase change so returning to the about screen offers the
  // latest resume point, not the one from when the screen opened.
  const saved = useMemo(
    () => (validSurah ? surahResumeAyah(n) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [validSurah, n, phase]
  );

  // The reader's A/A/A size and the journal may change while this screen is
  // underneath.
  useFocusEffect(
    useCallback(() => {
      setArabicScale(scaleFor(getSizeKey()));
      bumpPage();
    }, [bumpPage])
  );

  useEffect(() => {
    if (!validSurah) {
      return;
    }
    let active = true;
    setStatus("loading");
    Promise.all([
      loadSurahAyahs(n),
      // Both tafsirs' indexes come with the surah, so the commentary
      // button's label is right from the first paint.
      loadSurahTafsirIndexes(n),
      loadSurahs().catch<SurahMeta[]>(() => []),
    ])
      .then(([ayahData, indexData, surahList]) => {
        if (!active) {
          return;
        }
        setAyahs(ayahData);
        setIndexes(indexData);
        setMeta(surahList.find((s) => s.number === n));
        setStatus("ready");
      })
      .catch(() => {
        if (active) {
          setStatus("error");
        }
      });
    loadSurahInfo(n)
      .then((d) => {
        if (active && d) {
          setInfo(d);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [validSurah, n, attempt]);

  const name = meta?.name ?? `Surah ${n}`;
  const count = ayahs.length;

  const [intentionDraft, setIntentionDraft] = useState(() =>
    readIntentionDraft(n)
  );
  const [intentionFailed, setIntentionFailed] = useState(false);

  // Begin and Continue keep a typed intention; a failed save stays put.
  function start(at: number) {
    if (!keepIntention(n, name, intentionDraft)) {
      setIntentionFailed(true);
      return;
    }
    writeIntentionDraft(n, "");
    setIntentionDraft("");
    setIntentionFailed(false);
    setPhase(at);
  }

  // Deep link (?v=n): start straight at that verse once the surah loads.
  // Keyed on the param's value, so each new `v` is honoured once.
  const handledV = useRef<string | null>(null);
  useEffect(() => {
    if (status !== "ready") {
      return;
    }
    const key = String(params.v ?? "");
    if (handledV.current === key) {
      return;
    }
    handledV.current = key;
    const at = deepLinkPhase(params.v, count);
    if (at !== null) {
      setPhase(at);
    }
  }, [status, params.v, count]);

  // Remember the verse moved to. Opening one verse for a look isn't counted;
  // writing on it is (see ReflectionArea).
  const lastPhase = useRef(-1);
  useEffect(() => {
    const from = lastPhase.current;
    lastPhase.current = phase;
    if (from < 0 || phase < 0 || from === phase) {
      return;
    }
    const a = ayahs[Math.min(phase, count - 1)];
    if (a?.surah !== n) {
      return;
    }
    recordSurahTadabbur(n, a.ayah, phase >= count);
  }, [phase, ayahs, count, n]);

  // Each verse starts at the top: Next sits below the reflection area.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const contentRef = useRef<HostInstance>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ animated: false, y: 0 });
  }, [phase]);

  // Keep the focused reflection input above the keyboard.
  const focused = useRef<TextInputInstance | null>(null);
  const revealFocused = useCallback(() => {
    const input = focused.current;
    const content = contentRef.current;
    if (!input || !content) {
      return;
    }
    input.measureLayout(
      content,
      (_x, y) =>
        scrollRef.current?.scrollTo({
          animated: true,
          y: Math.max(0, y - space.xxl * 2),
        }),
      () => {}
    );
  }, []);
  useEffect(() => {
    const sub = Keyboard.addListener("keyboardDidShow", revealFocused);
    return () => sub.remove();
  }, [revealFocused]);
  const onFocusInput = useCallback(
    (input: TextInputInstance) => {
      focused.current = input;
      if (Keyboard.isVisible()) {
        revealFocused();
      }
    },
    [revealFocused]
  );

  /** Fetch the surah's tafsir once, on first request. */
  const ensureTafsir = useCallback(() => {
    if (tafsirPromise.current) {
      return;
    }
    setTafsirFailed(false);
    tafsirPromise.current = loadSurahTafsir(n)
      .then((t) => {
        setTafsir(t);
        return t;
      })
      .catch(() => {
        tafsirPromise.current = null;
        setTafsirFailed(true);
        const empty: SurahTafsir = {};
        return empty;
      });
  }, [n]);

  /** Read both tafsir indexes again, after one couldn't be read. */
  const retryIndexes = useCallback(() => {
    void loadSurahTafsirIndexes(n).then(setIndexes);
  }, [n]);

  const pickVerse = useCallback((ayah: number) => {
    setPickerOpen(false);
    tickSelection();
    setPhase(ayah - 1);
  }, []);
  const closePicker = useCallback(() => setPickerOpen(false), []);

  const share = useShareVerse();

  const openPage = useCallback(() => {
    router.push(surahPageHref(n));
  }, [n]);

  const title = (
    <Stack.Screen
      options={{ title: validSurah && status === "ready" ? name : "Tadabbur" }}
    />
  );

  const page = (children: ReactNode) => (
    <KeyboardAvoidingView
      style={{ backgroundColor: colors.cotton, flex: 1 }}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      {title}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="none"
        contentContainerStyle={{
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: space.lg,
          paddingTop: space.lg,
        }}
      >
        <View ref={contentRef} collapsable={false} style={{ gap: space.md }}>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );

  if (!validSurah) {
    return page(
      <View style={{ gap: space.md }}>
        <Text variant="h2">That surah isn’t here</Text>
        <Text variant="muted">That surah doesn’t exist.</Text>
        <View style={wordActions}>
          <Button kind="ghost" title="Go back" onPress={leave} />
        </View>
      </View>
    );
  }

  if (status === "loading") {
    return page(
      <View
        style={{ alignItems: "center", flexDirection: "row", gap: space.sm }}
        accessible
        accessibilityLabel="Opening the surah"
        accessibilityLiveRegion="polite"
      >
        <ActivityIndicator color={colors.indigo} />
        <Text variant="muted">Opening the surah…</Text>
      </View>
    );
  }

  if (status === "error" || count === 0) {
    return page(
      <View style={{ gap: space.md }}>
        <Text variant="h2">We couldn’t open this surah</Text>
        <Text variant="muted">
          Something interrupted it opening. Try again in a moment.
        </Text>
        <View style={actionRow}>
          <CartoucheButton
            title="Try again"
            onPress={() => setAttempt((x) => x + 1)}
          />
          <CartoucheButton second title="Go back" onPress={leave} />
        </View>
      </View>
    );
  }

  // About screen: background first, then the way in.
  if (phase < 0) {
    const resumeAyah = resumeAyahFor(saved, count);
    const showPage = hasSurahPage(getEntries(), n);
    return page(
      <>
        <FadeRise reduce={reduce} style={{ gap: space.sm }}>
          <SurahOpening surah={n} name={meta?.name} />
          <Text variant="muted" style={{ textAlign: "center" }}>
            {verseCount(count)}, one at a time.
          </Text>
        </FadeRise>
        {info ? (
          <FadeRise reduce={reduce} delay={60}>
            <InfoText text={info.text} />
          </FadeRise>
        ) : null}
        <FadeRise reduce={reduce} delay={75}>
          <SurahInBrief surah={n} ayahCount={count} />
        </FadeRise>
        <FadeRise reduce={reduce} delay={90}>
          <IntentionField
            surah={n}
            draft={intentionDraft}
            onDraft={(d) => {
              writeIntentionDraft(n, d);
              setIntentionDraft(d);
              setIntentionFailed(false);
            }}
            failed={intentionFailed}
            onFocusInput={onFocusInput}
          />
        </FadeRise>
        <FadeRise reduce={reduce} delay={120} style={{ gap: space.xs }}>
          <View style={actionRow}>
            <CartoucheButton
              title={
                resumeAyah === null
                  ? "Begin pondering"
                  : `Continue from verse ${resumeAyah}`
              }
              onPress={() => start(resumeAyah === null ? 0 : resumeAyah - 1)}
            />
            {resumeAyah === null || resumeAyah === 1 ? null : (
              <CartoucheButton
                second
                title="Start from verse 1"
                onPress={() => start(0)}
              />
            )}
          </View>
          <View
            style={{
              columnGap: space.md,
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              marginHorizontal: -5,
            }}
          >
            {showPage ? (
              <Button
                kind="ghost"
                title={surahPageLabel(name)}
                onPress={openPage}
              />
            ) : null}
          </View>
        </FadeRise>
      </>
    );
  }

  // Completion screen.
  if (phase >= count) {
    const intention = currentIntention(getEntries(), n);
    return page(
      <>
        <FadeRise reduce={reduce} style={{ gap: space.sm }}>
          <Text
            variant="h1"
            maxFontSizeMultiplier={HEADING_MAX_SCALE}
            style={pageHeading}
          >
            You’ve sat with all of {name}.
          </Text>
          <Text variant="soft">
            {verseCount(count)}, pondered at your own pace. May what you wrote
            stay with you.
          </Text>
        </FadeRise>
        {intention ? (
          <FadeRise reduce={reduce} delay={30}>
            <IntentionQuote label="You began with:" body={intention} />
          </FadeRise>
        ) : null}
        <FadeRise reduce={reduce} delay={60} style={actionRow}>
          {n < 114 ? (
            <CartoucheButton
              title="Next surah"
              onPress={() =>
                router.replace({
                  params: { surah: String(n + 1) },
                  pathname: "/tadabbur/[surah]",
                })
              }
            />
          ) : null}
          <CartoucheButton second title="Done" onPress={leave} />
        </FadeRise>
        <FadeRise reduce={reduce} delay={60} style={wordActions}>
          <Button
            kind="ghost"
            title={`See your page on ${name}`}
            onPress={openPage}
          />
        </FadeRise>
        <FadeRise reduce={reduce} delay={75}>
          <SurahReflection
            key={n}
            surah={n}
            ayahCount={count}
            onSaved={bumpPage}
          />
        </FadeRise>
        <FadeRise reduce={reduce} delay={90}>
          <FeelingCloud surah={n} />
        </FadeRise>
      </>
    );
  }

  // One verse per step.
  const a = ayahs[phase];
  const groups = {
    ibnKathir:
      indexes.ibnKathir && tafsirGroup(indexes.ibnKathir, ayahs, a.ayah),
    saadi: indexes.saadi && tafsirGroup(indexes.saadi, ayahs, a.ayah),
  };

  return page(
    <>
      <View
        style={{
          alignItems: "center",
          columnGap: space.sm,
          flexDirection: "row",
          flexWrap: "wrap",
          marginRight: -5,
        }}
      >
        <View
          accessible
          accessibilityRole="text"
          accessibilityLabel={`Verse ${phase + 1} of ${count}`}
          accessibilityLiveRegion="polite"
          style={{
            backgroundColor: colors.indigoWash,
            flexBasis: 120,
            flexGrow: 1,
            height: 3,
          }}
        >
          <View
            style={{
              backgroundColor: colors.indigo,
              height: 3,
              width: `${((phase + 1) / count) * 100}%`,
            }}
          />
        </View>
        <Button
          kind="ghost"
          title="Go to a verse"
          accessibilityHint="Opens a list of every verse in this surah"
          onPress={() => setPickerOpen(true)}
        />
      </View>

      <FadeRise key={phase} reduce={reduce} style={{ gap: space.md }}>
        <View style={{ gap: space.sm }}>
          <View
            style={{
              alignItems: "center",
              flexDirection: "row",
              gap: space.sm + 4,
            }}
          >
            <View
              importantForAccessibility="no-hide-descendants"
              accessibilityElementsHidden
            >
              <Star label={a.ayah} size={42} tone="plain" />
            </View>
            <Text variant="eyebrow" style={{ flexShrink: 1 }}>
              {name}, {a.verseKey}
            </Text>
            <View
              style={{ backgroundColor: colors.line, flex: 1, height: 1 }}
            />
          </View>
          <ArabicText
            scale={arabicScale}
            selectable
            accessibilityLanguage="ar"
            style={{ marginBottom: space.sm, marginTop: space.sm }}
          >
            {a.arabic}
          </ArabicText>
          <Text variant="translation" selectable>
            {a.translation}
          </Text>
        </View>

        <VerseCommentary
          key={a.verseKey}
          ayah={a}
          groups={groups}
          retryIndexes={retryIndexes}
          ensureTafsir={ensureTafsir}
          tafsir={tafsir}
          tafsirFailed={tafsirFailed}
          actions={
            <ActionLink
              title={share.label ?? "Share"}
              accessibilityLabel={share.label ?? `Share verse ${a.verseKey}`}
              onPress={() => void share.share(a)}
            />
          }
        />

        <ReflectionArea
          key={`r-${a.verseKey}`}
          verseKey={a.verseKey}
          surah={n}
          name={name}
          initial={drafts.current?.[a.verseKey] ?? EMPTY_REFLECTION}
          onDraft={onDraft}
          onFocusInput={onFocusInput}
        />
      </FadeRise>

      <View style={[actionRow, { marginTop: space.md }]}>
        <CartoucheButton
          title={phase + 1 === count ? "Finish" : "Next verse"}
          onPress={() => setPhase((p) => p + 1)}
        />
        <CartoucheButton
          second
          title="Back"
          onPress={() => setPhase((p) => Math.max(-1, p - 1))}
        />
      </View>

      <VersePicker
        visible={pickerOpen}
        ayahs={ayahs}
        currentAyah={a.ayah}
        onPick={pickVerse}
        onClose={closePicker}
      />
    </>
  );
}
