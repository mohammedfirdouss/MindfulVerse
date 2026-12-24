import {
  homeCircle,
  homeJoined,
  khatmToday,
} from "@mindfulverse/core/circleKhatm";
import {
  getJoinedCircle,
  getJoinedCircles,
  onJoinedCircleChange,
  refreshJoinedCircle,
} from "@mindfulverse/core/circles";
import type { Circle } from "@mindfulverse/core/circles";
import { getCircleSurah } from "@mindfulverse/core/circleSurah";
import { todayVerseScale } from "@mindfulverse/core/dailyVerse";
import { loadAyahsByKeys, loadSurahs } from "@mindfulverse/core/data";
import { checkedInToday, getEntries } from "@mindfulverse/core/journal";
import {
  currentStreak,
  daysAway,
  getLastRead,
  putSurahAside,
  surahMarks,
  yourSurah,
} from "@mindfulverse/core/progress";
import type { SurahMark } from "@mindfulverse/core/progress";
import { getSizeKey, scaleFor } from "@mindfulverse/core/readingPrefs";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import type { Ayah, SurahMeta } from "@mindfulverse/core/types";
import {
  WORD_MEANINGS_BOOK,
  WORD_MEANINGS_BOOK_URL,
  WORD_MEANINGS_CREDIT,
} from "@mindfulverse/core/wordByWord";
// Home (web: apps/web/src/pages/Home.tsx): greeting, streak, the surah journal
// first, a due follow-up, the verse of the day, a few themes, then the places
// to go with more time.
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, Linking, View } from "react-native";

import { createThrottle } from "../../src/components/Circles/throttle";
import { useCircleCountLine } from "../../src/components/Circles/useCircleCount";
import { FollowUpCard } from "../../src/components/Home/FollowUpCard";
import { HomeEntry } from "../../src/components/Home/HomeEntry";
import { HomeHeader } from "../../src/components/Home/HomeHeader";
import {
  greeting,
  readDesc,
  streakLine,
} from "../../src/components/Home/homeModel";
import type { VersePos } from "../../src/components/Home/homeModel";
import {
  Hairline,
  HomeSection,
  WORD_INSET,
} from "../../src/components/Home/HomeSection";
import { KhatmCard } from "../../src/components/Home/KhatmCard";
import { chooseLead } from "../../src/components/Home/leadModel";
import { SurahLead } from "../../src/components/Home/SurahLead";
import { ThemeSection } from "../../src/components/Home/ThemeSection";
import { rhythmView } from "../../src/components/Home/weekModel";
import type { RhythmView } from "../../src/components/Home/weekModel";
import { WeekRhythm } from "../../src/components/Home/WeekRhythm";
import { space, useTheme } from "../../src/theme";
import { ArabicText, Button, Screen, Text } from "../../src/ui";
import { useReducedMotion } from "../../src/ui/FadeRise";
import { useVerseOfTheDay } from "../../src/useVerseOfTheDay";

const circleRefresh = createThrottle();

interface Local {
  /** Days since the visit before today, for the welcome back. */
  away: number;
  hour: number;
  streak: number;
  lastRead: VersePos | null;
  doneToday: boolean;
  deeper: VersePos | null;
  circleSurah: number | null;
  marks: Map<number, SurahMark>;
  rhythm: RhythmView | null;
  scale: number;
}

// Nothing in core is reactive: read it all again whenever Home regains focus
// (back from the check-in, the reader, a tadabbur, a sync, or a circle link
// opened while Home sat underneath).
function readLocal(): Local {
  return {
    circleSurah: getCircleSurah()?.surah ?? null,
    deeper: yourSurah(),
    doneToday: checkedInToday(),
    hour: new Date().getHours(),
    lastRead: getLastRead(),
    marks: surahMarks(),
    rhythm: rhythmView(getEntries(), new Date()),
    scale: scaleFor(getSizeKey()),
    away: daysAway(),
    streak: currentStreak(),
  };
}

export default function Home() {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const [local, setLocal] = useState<Local>(readLocal);
  const [joined, setJoined] = useState<Circle | null>(getJoinedCircle);
  const [joinedCount, setJoinedCount] = useState(
    () => getJoinedCircles().length
  );
  // Rechecked on focus and on return from the background, so the day can
  // turn while the app sits open.
  const verseKey = useVerseOfTheDay();
  const [hero, setHero] = useState<Ayah | null>(null);
  const [heroError, setHeroError] = useState(false);
  const [surahs, setSurahs] = useState<Map<number, SurahMeta>>(new Map());
  // The count line is about the circle the lead shows.
  const circleCount = useCircleCountLine(
    homeCircle(joined, getJoinedCircles(), khatmToday())
  );
  const surahNames = useMemo(
    () => new Map([...surahs].map(([n, s]) => [n, s.name])),
    [surahs]
  );

  // A sync brings in days from other devices: re-read the streak and week.
  useEffect(
    () =>
      onSyncStatus((s) => {
        if (s === "synced") {
          setLocal(readLocal());
        }
      }),
    []
  );

  useEffect(
    () =>
      onJoinedCircleChange((primary) => {
        setJoined(primary);
        setJoinedCount(getJoinedCircles().length);
      }),
    []
  );

  // The day can turn while the app sits in the background.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        setLocal(readLocal());
      }
    });
    return () => sub.remove();
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLocal(readLocal());
      setJoined(getJoinedCircle());
      setJoinedCount(getJoinedCircles().length);
      // The owner may have moved the circle on to another surah or verse.
      // Asked at most once every two minutes per circle.
      const joinedCode = getJoinedCircle()?.code;
      if (joinedCode && circleRefresh.due(joinedCode, Date.now())) {
        void refreshJoinedCircle();
      }
    }, [])
  );

  useEffect(() => {
    let alive = true;
    loadSurahs()
      .then(
        (list) => alive && setSurahs(new Map(list.map((s) => [s.number, s])))
      )
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!verseKey) {
      return;
    }
    let alive = true;
    setHeroError(false);
    loadAyahsByKeys([verseKey])
      .then((a) => {
        if (!alive) {
          return;
        }
        setHero(a[0] ?? null);
        if (!a[0]) {
          setHeroError(true);
        }
      })
      .catch(() => alive && setHeroError(true));
    return () => {
      alive = false;
    };
  }, [verseKey]);

  const {
    away,
    hour,
    streak,
    lastRead,
    doneToday,
    deeper,
    circleSurah,
    marks,
    rhythm,
    scale,
  } = local;
  const tadabburHref = deeper
    ? ({
        params: { surah: String(deeper.surah), v: String(deeper.ayah) },
        pathname: "/tadabbur/[surah]",
      } as const)
    : "/tadabbur";
  const surahName = hero ? surahNames.get(hero.surah) : undefined;

  return (
    <Screen avoidKeyboard>
      <HomeHeader
        date={todayLabel()}
        greeting={greeting(hour)}
        returning={streakLine(streak, away)}
        streak={streak}
      />

      <SurahLead
        lead={chooseLead(
          deeper,
          circleSurah,
          homeJoined(joined, getJoinedCircles(), khatmToday()),
          {
            joinedAll: getJoinedCircles(),
            today: khatmToday(),
          }
        )}
        surahs={surahs}
        marks={marks}
        surahNames={surahNames}
        joinedCount={joinedCount}
        reduce={reduce}
        onNotNow={(surah) => {
          putSurahAside(surah);
          setLocal(readLocal());
        }}
      />
      {circleCount ? (
        <HomeSection style={{ paddingTop: 16 }}>
          <Text variant="soft" style={{ fontSize: 15.5, lineHeight: 22 }}>
            {circleCount}
          </Text>
        </HomeSection>
      ) : null}

      <HomeSection accessibilityLabel="Today’s verse">
        <View
          style={{
            alignItems: "baseline",
            columnGap: 16,
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            marginBottom: space.xs,
          }}
        >
          <Text variant="h2">Today’s verse</Text>
          {hero ? (
            <Text variant="muted" style={{ fontSize: 14.5, lineHeight: 20 }}>
              {surahName ? `${surahName} ` : ""}
              {hero.surah}:{hero.ayah}
            </Text>
          ) : null}
        </View>
        {hero ? (
          <View>
            <ArabicText scale={scale * todayVerseScale(hero.arabic)}>
              {hero.arabic}
            </ArabicText>
            <Text
              variant="translation"
              style={{ fontSize: 19, lineHeight: 29, marginTop: 6 }}
            >
              {hero.translation}
            </Text>
          </View>
        ) : (
          <Text variant="soft">
            {heroError
              ? "Today’s verse isn’t ready yet. Try again shortly."
              : "Opening today’s verse…"}
          </Text>
        )}

        <View
          style={{
            alignItems: "flex-start",
            marginLeft: doneToday ? 0 : WORD_INSET,
            marginTop: space.sm,
          }}
        >
          {doneToday ? (
            <Text variant="soft" style={{ fontSize: 15.5, lineHeight: 22 }}>
              Today’s reflection is saved.
            </Text>
          ) : (
            <Button
              kind="ghost"
              title="Reflect on today’s verse"
              onPress={() => router.push("/checkin")}
            />
          )}
        </View>
      </HomeSection>

      <KhatmCard />

      <FollowUpCard surahNames={surahNames} reduce={reduce} />

      {rhythm ? <WeekRhythm rhythm={rhythm} /> : null}

      <ThemeSection />

      <HomeSection accessibilityLabel="Sections" style={{ paddingTop: 6 }}>
        <HomeEntry
          title="Tadabbur"
          desc="Ponder the Qur’an, surah by surah."
          href={tadabburHref}
        />
        <Hairline />
        <HomeEntry
          title="Read"
          desc={readDesc(
            lastRead,
            lastRead ? surahNames.get(lastRead.surah) : undefined
          )}
          href={
            lastRead
              ? {
                  params: {
                    surah: String(lastRead.surah),
                    v: String(lastRead.ayah),
                  },
                  pathname: "/read/[surah]",
                }
              : "/read"
          }
        />
        <Hairline />
        <HomeEntry
          title="Circles"
          desc="Read a surah together with friends."
          href="/circles"
        />
      </HomeSection>

      {/* Required attribution: the translation is CC BY-NC-ND. */}
      <Text
        variant="muted"
        style={{
          fontSize: 13.6,
          lineHeight: 20,
          marginTop: space.md,
          textAlign: "center",
        }}
      >
        English translation by{" "}
        <Text
          accessibilityRole="link"
          onPress={() => void Linking.openURL("https://www.clearquran.com")}
          style={{ color: colors.indigo, fontSize: 13.6, lineHeight: 20 }}
        >
          Talal Itani (ClearQuran)
        </Text>
      </Text>
      {/* The authors' condition for using their word meanings. */}
      <Text
        variant="muted"
        style={{ fontSize: 13.6, lineHeight: 20, textAlign: "center" }}
      >
        {WORD_MEANINGS_CREDIT.replace(
          "Ms. Kausar Khatri",
          "Ms.\u00A0Kausar\u00A0Khatri"
        )}
        {"\n"}
        <Text
          accessibilityRole="link"
          onPress={() =>
            void Linking.openURL(WORD_MEANINGS_BOOK_URL).catch(() => {})
          }
          style={{ color: colors.indigo, fontSize: 13.6, lineHeight: 20 }}
        >
          {WORD_MEANINGS_BOOK}
        </Text>
      </Text>
    </Screen>
  );
}

/** "Wednesday, 7 October" in the phone's language. */
function todayLabel(): string {
  try {
    return new Date().toLocaleDateString(undefined, {
      day: "numeric",
      month: "long",
      weekday: "long",
    });
  } catch {
    return new Date().toDateString();
  }
}
