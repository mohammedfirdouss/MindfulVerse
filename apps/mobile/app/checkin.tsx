import {
  loadAyahsByKeys,
  loadEmotions,
  loadSurahs,
} from "@mindfulverse/core/data";
import { readCheckinDraft, writeCheckinDraft } from "@mindfulverse/core/drafts";
import {
  FEELING_TEXT_MAX,
  FEELING_TEXT_MIN,
  matchFeelings,
} from "@mindfulverse/core/feelingMatch";
import { addEntry, checkedInToday } from "@mindfulverse/core/journal";
import { getSizeKey, scaleFor } from "@mindfulverse/core/readingPrefs";
import type { Ayah, EmotionEntry } from "@mindfulverse/core/types";
// Daily check-in (web: apps/web/src/pages/CheckIn.tsx). Pushed from Home and
// the target of the daily-verse / welcome push (data.url "/checkin"), so it
// must stand on its own on a cold start.
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";

import { AyahView } from "../src/components/CheckIn/AyahView";
import { keepNote, openingStage } from "../src/components/CheckIn/flow";
import type { CheckInStage } from "../src/components/CheckIn/flow";
import { Reveal } from "../src/components/CheckIn/Reveal";
import {
  actionRow,
  HEADING_MAX_SCALE,
  pageHeading,
  wordActions,
  wordAtEdge,
} from "../src/components/Tadabbur/layout";
import { LineField } from "../src/components/Tadabbur/LineField";
import { WordChoice, wordChoices } from "../src/components/Tadabbur/WordChoice";
import { tapSuccess, tickSelection } from "../src/platform/haptics";
import { useShareVerse } from "../src/share";
import { fonts, space, useTheme } from "../src/theme";
import { Button, CartoucheButton, SaveFailed, Screen, Text } from "../src/ui";
import { useReducedMotion } from "../src/ui/FadeRise";
import { useVerseOfTheDay } from "../src/useVerseOfTheDay";

const VERSE_PROMPT = "What stays with you from this verse?";

/** Verses shown for a feeling before "Show more". */
const FIRST_VERSES = 3;

/** Pause in typing before the suggestions update. */
const MATCH_DEBOUNCE_MS = 250;

export default function CheckIn() {
  const { colors } = useTheme();
  const router = useRouter();
  const [scale, setScale] = useState(() => scaleFor(getSizeKey()));

  // Shared with the Home hero — one verse of the day across the app.
  // An app left open past midnight greets the new day's verse rather than tag
  // a fresh reflection with yesterday's.
  const dailyKey = useVerseOfTheDay();
  useFocusEffect(
    useCallback(() => {
      setScale(scaleFor(getSizeKey()));
    }, [])
  );

  const [surahNames, setSurahNames] = useState<Map<number, string>>(new Map());
  useEffect(() => {
    let alive = true;
    loadSurahs()
      .then(
        (list) =>
          alive && setSurahNames(new Map(list.map((x) => [x.number, x.name])))
      )
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Verse of the day.
  const [dailyAyah, setDailyAyah] = useState<Ayah | null>(null);
  const [dailyError, setDailyError] = useState(false);

  // One thing at a time: the heart first, then the verse, then an optional
  // reflection. Already checked in today (or words left half written) opens
  // straight on the verse.
  const reduce = useReducedMotion();
  const [doneToday] = useState(() => checkedInToday());
  const [stage, setStage] = useState<CheckInStage>(() =>
    openingStage(doneToday, readCheckinDraft())
  );

  // Journal for the verse of the day. The draft is written on every change,
  // so nothing typed is lost to leaving the screen or the app being killed.
  const [journalBody, setJournalBody] = useState(readCheckinDraft);
  const [saved, setSaved] = useState(
    () => doneToday && !readCheckinDraft().trim()
  );
  const [saveFailed, setSaveFailed] = useState(false);

  const share = useShareVerse();

  // Emotion picker.
  const [emotions, setEmotions] = useState<EmotionEntry[]>([]);
  const [emotionsError, setEmotionsError] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [emotionAyahs, setEmotionAyahs] = useState<Ayah[]>([]);
  const [emotionAyahsError, setEmotionAyahsError] = useState(false);
  // Three verses keep the screen calm; the rest wait behind "Show more".
  const [showAllVerses, setShowAllVerses] = useState(false);
  const [emotionLoading, setEmotionLoading] = useState(false);
  // Only the latest emotion tap may fill the list — a slow earlier fetch must
  // not land under a newer framing.
  const emotionReq = useRef(0);

  // A feeling in the reader's own words (web: CheckIn.tsx). It is matched on
  // the device against the chips and never sent, saved or tracked; only a
  // tapped chip's id is.
  const [ownWords, setOwnWords] = useState("");
  const [settledWords, setSettledWords] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setSettledWords(ownWords), MATCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [ownWords]);
  const suggestions = useMemo(() => {
    const byId = new Map(emotions.map((e) => [e.id, e]));
    return matchFeelings(settledWords, [...byId.keys()]).flatMap((m) => {
      const entry = byId.get(m.id);
      return entry ? [entry] : [];
    });
  }, [emotions, settledWords]);
  const noMatch =
    suggestions.length === 0 && settledWords.trim().length >= FEELING_TEXT_MIN;

  useEffect(() => {
    if (!dailyKey) {
      return;
    }
    let alive = true;
    setDailyError(false);
    // Yesterday's verse must not be saved with today's words.
    setDailyAyah(null);
    setSaved(checkedInToday() && !readCheckinDraft().trim());
    loadAyahsByKeys([dailyKey])
      .then((ayahs) => {
        if (!alive) {
          return;
        }
        setDailyAyah(ayahs[0] ?? null);
        if (!ayahs[0]) {
          setDailyError(true);
        }
      })
      .catch(() => {
        if (alive) {
          setDailyError(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [dailyKey]);

  useEffect(() => {
    let alive = true;
    loadEmotions()
      .then((list) => alive && setEmotions(list))
      .catch(() => alive && setEmotionsError(true));
    return () => {
      alive = false;
    };
  }, []);

  const selected = useMemo(
    () => emotions.find((e) => e.id === selectedId) ?? null,
    [emotions, selectedId]
  );

  function selectEmotion(entry: EmotionEntry): void {
    setStage("verse");
    setSelectedId(entry.id);
    setEmotionAyahs([]);
    setEmotionAyahsError(false);
    setShowAllVerses(false);
    setEmotionLoading(true);
    const req = ++emotionReq.current;
    loadAyahsByKeys(entry.verseKeys)
      .then((ayahs) => {
        if (req !== emotionReq.current) {
          return;
        }
        setEmotionAyahs(ayahs);
        setEmotionLoading(false);
      })
      .catch(() => {
        if (req !== emotionReq.current) {
          return;
        }
        setEmotionAyahsError(true);
        setEmotionLoading(false);
      });
  }

  // "Find a verse" (or the keyboard's search key) goes straight to the closest
  // feeling, without waiting for the pause in typing.
  function findOwnWords(): void {
    const [best] = matchFeelings(
      ownWords,
      emotions.map((x) => x.id)
    );
    const entry = best && emotions.find((x) => x.id === best.id);
    if (entry) {
      selectEmotion(entry);
    } else {
      setSettledWords(ownWords);
    }
  }

  function saveJournal(): void {
    const body = journalBody.trim();
    if (!body) {
      return;
    }
    try {
      addEntry({
        prompt: VERSE_PROMPT,
        body,
        // ref carries the verse this reflection was written about, so the
        // journal can show the ayah alongside the entry.
        context: { kind: "checkin", ref: dailyAyah?.verseKey },
      });
    } catch {
      setSaveFailed(true);
      return;
    }
    setSaveFailed(false);
    setJournalBody("");
    writeCheckinDraft("");
    setSaved(true);
    tapSuccess();
  }

  const atVerse = stage === "verse";
  const note = keepNote(journalBody, saved);
  const canSave = note === "draft";
  const sectionHeading = {
    color: colors.indigoDeep,
    fontFamily: fonts.readSemiBold,
    fontSize: 20,
    letterSpacing: -0.2,
    lineHeight: 27,
  } as const;

  return (
    <Screen edges="bottom" avoidKeyboard>
      <View>
        <Text
          variant="h1"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={pageHeading}
        >
          How is your heart today?
        </Text>
        {atVerse ? null : (
          <Text
            variant="soft"
            style={{ fontSize: 17, lineHeight: 25, marginTop: space.sm }}
          >
            Tap a word if one fits.
          </Text>
        )}
      </View>

      {/* The heart: one tap, optional, with room to say it in other words. Once the verse is open
            the words stay at the top, so a feeling can always be changed. */}
      <View
        style={{
          gap: atVerse ? space.sm : space.md,
          marginTop: atVerse ? 0 : space.sm,
        }}
      >
        {emotionsError ? (
          <Text variant="muted">Not ready yet. Try again shortly.</Text>
        ) : emotions.length === 0 ? (
          <Text variant="muted">Gathering a few words for you…</Text>
        ) : (
          <View style={wordChoices}>
            {emotions.map((entry) => (
              <WordChoice
                key={entry.id}
                word={entry.label}
                on={entry.id === selectedId}
                onPress={() => selectEmotion(entry)}
              />
            ))}
          </View>
        )}

        {emotions.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <Text
              nativeID="checkin-own-label"
              style={{
                color: colors.inkSoft,
                fontFamily: fonts.readSemiBold,
                fontSize: 15,
                lineHeight: 21,
              }}
            >
              Or describe it in your own words
            </Text>
            <View
              style={{
                alignItems: "center",
                columnGap: space.sm,
                flexDirection: "row",
                flexWrap: "wrap",
              }}
            >
              <LineField
                accessibilityLabel="Or describe it in your own words"
                accessibilityLabelledBy="checkin-own-label"
                accessibilityHint="Suggests a feeling to tap. Your words stay on this device."
                value={ownWords}
                onChangeText={setOwnWords}
                onSubmitEditing={findOwnWords}
                maxLength={FEELING_TEXT_MAX}
                placeholder="I feel…"
                autoComplete="off"
                autoCorrect
                importantForAutofill="no"
                returnKeyType="search"
                minHeight={48}
                style={{ flexBasis: 150, flexGrow: 1, flexShrink: 1 }}
              />
              {ownWords.trim() === "" ? null : (
                <Button
                  kind="ghost"
                  title="Find a verse"
                  onPress={findOwnWords}
                />
              )}
            </View>
            <View accessibilityLiveRegion="polite" style={{ gap: space.sm }}>
              {suggestions.length > 0 ? (
                <View
                  style={{
                    columnGap: space.md,
                    flexDirection: "row",
                    flexWrap: "wrap",
                    marginLeft: -5,
                  }}
                >
                  {suggestions.map((entry) => (
                    <Button
                      key={entry.id}
                      kind="ghost"
                      title={`Sounds like: ${entry.label}`}
                      onPress={() => {
                        tickSelection();
                        selectEmotion(entry);
                      }}
                    />
                  ))}
                </View>
              ) : null}
              {noMatch ? (
                <Text variant="muted" style={{ fontSize: 15, lineHeight: 21 }}>
                  No close match. Pick the feeling that’s nearest above.
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {atVerse ? null : (
          <View style={wordActions}>
            <Button
              kind="ghost"
              title="Just show me today’s verse"
              onPress={() => setStage("verse")}
            />
          </View>
        )}
      </View>

      {atVerse ? (
        <Reveal reduce={reduce} style={{ gap: space.lg }}>
          {/* The feeling's verses first: they answer the tap. */}
          {selected ? (
            <Reveal key={selected.id} reduce={reduce} style={{ gap: space.md }}>
              <Text
                variant="h2"
                style={{ color: colors.ink, fontSize: 18.7, lineHeight: 26 }}
              >
                {selected.framing}
              </Text>
              {emotionAyahsError ? (
                <Text variant="muted">Not ready yet. Try again shortly.</Text>
              ) : emotionLoading ? (
                <Text variant="muted">Gathering a few verses…</Text>
              ) : (
                <>
                  {emotionAyahs
                    .slice(0, showAllVerses ? undefined : FIRST_VERSES)
                    .map((ayah, i) => (
                      <Reveal
                        key={ayah.verseKey}
                        reduce={reduce}
                        delay={Math.min(
                          (i < FIRST_VERSES ? i : i - FIRST_VERSES) * 40,
                          120
                        )}
                      >
                        <View
                          style={{
                            borderTopColor: colors.line,
                            borderTopWidth: 1,
                            paddingTop: space.sm,
                          }}
                        >
                          <AyahView
                            ayah={ayah}
                            surahName={surahNames.get(ayah.surah)}
                            scale={scale}
                          />
                        </View>
                      </Reveal>
                    ))}
                  {!showAllVerses && emotionAyahs.length > FIRST_VERSES ? (
                    <View style={wordActions}>
                      <Button
                        kind="ghost"
                        title={`Show ${emotionAyahs.length - FIRST_VERSES} more ${
                          emotionAyahs.length - FIRST_VERSES === 1
                            ? "verse"
                            : "verses"
                        }`}
                        accessibilityState={{ expanded: false }}
                        onPress={() => setShowAllVerses(true)}
                      />
                    </View>
                  ) : null}
                </>
              )}
            </Reveal>
          ) : null}

          {/* Verse of the day, after them. */}
          <View
            style={{
              borderTopColor: colors.line,
              borderTopWidth: 1,
              paddingTop: space.md,
            }}
          >
            {selected ? (
              <Text variant="eyebrow" accessibilityRole="header">
                Verse of the day
              </Text>
            ) : null}
            {dailyError ? (
              <Text variant="soft">
                Today’s verse isn’t ready yet. Try again shortly.
              </Text>
            ) : dailyAyah ? (
              <AyahView
                ayah={dailyAyah}
                surahName={surahNames.get(dailyAyah.surah)}
                scale={scale}
                lead
                trailing={
                  <Button
                    kind="ghost"
                    title={share.label ?? "Share this verse"}
                    style={wordAtEdge}
                    accessibilityLabel={
                      share.label ?? `Share verse ${dailyAyah.verseKey}`
                    }
                    onPress={() => void share.share(dailyAyah)}
                  />
                }
              />
            ) : (
              <Text variant="soft">Bringing today’s verse to you…</Text>
            )}
          </View>

          {/* An optional reflection, last. */}
          <View
            style={{
              borderTopColor: colors.line,
              borderTopWidth: 1,
              gap: space.md,
              paddingTop: space.lg,
            }}
          >
            <View style={{ gap: space.xs }}>
              <Text nativeID="checkin-journal-label" style={sectionHeading}>
                {VERSE_PROMPT}
              </Text>
              <Text variant="muted" style={{ fontSize: 15, lineHeight: 21 }}>
                A line is plenty.
              </Text>
            </View>
            <LineField
              accessibilityLabel={VERSE_PROMPT}
              accessibilityLabelledBy="checkin-journal-label"
              accessibilityHint="Optional. Your words are kept as a draft while you write."
              value={journalBody}
              onChangeText={(v) => {
                setJournalBody(v);
                writeCheckinDraft(v);
                if (saved) {
                  setSaved(false);
                }
              }}
              placeholder="Write as much or as little as you like…"
              multiline
              minHeight={104}
            />
            <View style={actionRow}>
              <CartoucheButton
                title="Keep in journal"
                onPress={saveJournal}
                disabled={!canSave}
              />
              {note === "draft" ? (
                <Text
                  variant="muted"
                  style={{ fontSize: 14.5, lineHeight: 20 }}
                >
                  Draft saved on this device
                </Text>
              ) : null}
              <Text
                variant="soft"
                role="status"
                accessibilityLiveRegion="polite"
                style={{ fontSize: 15.5, lineHeight: 22 }}
              >
                {note === "kept" ? "Kept in your journal ✓" : ""}
              </Text>
            </View>
            {saveFailed ? <SaveFailed /> : null}
          </View>
        </Reveal>
      ) : null}

      {/* Opened cold from a push there is nothing to go back to. */}
      {router.canGoBack() ? null : (
        <View style={wordActions}>
          <Button
            kind="ghost"
            title="Go home"
            onPress={() => router.navigate("/")}
          />
        </View>
      )}
    </Screen>
  );
}
