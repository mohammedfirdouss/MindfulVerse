import {
  arabicSurahName,
  revelationPlace,
} from "@mindfulverse/core/surahNames";
import type { Division, SurahMeta } from "@mindfulverse/core/types";
import { memo } from "react";
import { useWindowDimensions, View } from "react-native";

import { fonts, radius, space, useTheme } from "../../theme";
import { ArabicText, LinkPressable, Star, surahTone, Text } from "../../ui";

/** href for "surah s from ayah a": no ?v= when it starts at the top. */
export function verseHref(surah: number, ayah: number) {
  return ayah > 1
    ? ({
        params: { surah: String(surah), v: String(ayah) },
        pathname: "/read/[surah]",
      } as const)
    : ({
        params: { surah: String(surah) },
        pathname: "/read/[surah]",
      } as const);
}

const STAR = 42;
const GAP = 14;
const STACK_SCALE = 1.3;

/** Gold for the surah last read, blue for one finished in Tadabbur. */
function placeInSurah(finished: boolean, lastRead: boolean) {
  return {
    said: `${lastRead ? ", last read" : ""}${finished ? ", finished in Tadabbur" : ""}`,
    tone: surahTone(lastRead ? "current" : finished ? "done" : undefined),
  };
}

/** One surah in the index: its number in a star, name and place of revelation,
 *  the Arabic name on the right. */
export const SurahRow = memo(
  ({
    surah,
    finished,
    lastRead,
  }: {
    surah: SurahMeta;
    finished: boolean;
    lastRead: boolean;
  }) => {
    const { colors } = useTheme();
    const { said, tone } = placeInSurah(finished, lastRead);
    const ayahs = `${surah.ayahCount} ${surah.ayahCount === 1 ? "verse" : "verses"}`;
    const place = revelationPlace(surah.number);
    const arabic = arabicSurahName(surah.number);
    const { fontScale } = useWindowDimensions();
    // Large text: the Arabic name goes under the English one.
    const stacked = fontScale > STACK_SCALE;
    const arabicName = arabic ? (
      <ArabicText
        importantForAccessibility="no"
        accessibilityElementsHidden
        numberOfLines={stacked ? undefined : 1}
        style={{
          flexShrink: 0,
          fontSize: 22,
          lineHeight: 40,
          maxWidth: stacked ? undefined : "40%",
          textAlign: stacked ? "left" : "right",
        }}
      >
        {arabic}
      </ArabicText>
    ) : null;
    return (
      <LinkPressable
        href={verseHref(surah.number, 1)}
        accessibilityLabel={`Surah ${surah.number}, ${surah.name}, ${place ? `${place}, ` : ""}${ayahs}${said}`}
        style={({ pressed }) => ({
          alignItems: "center",
          backgroundColor: pressed ? colors.indigoWash : "transparent",
          borderRadius: radius.md,
          flexDirection: "row",
          gap: GAP,
          marginHorizontal: -space.sm,
          paddingHorizontal: space.sm,
          paddingVertical: 12,
        })}
      >
        <Star label={surah.number} size={STAR} tone={tone} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            style={{
              fontFamily: fonts.readSemiBold,
              fontSize: 17.5,
              lineHeight: 24,
            }}
          >
            {surah.name}
          </Text>
          <Text variant="muted" style={{ fontSize: 14, lineHeight: 20 }}>
            {place ? `${place}, ` : ""}
            {ayahs}
          </Text>
          {stacked ? arabicName : null}
        </View>
        {stacked ? null : arabicName}
      </LinkPressable>
    );
  }
);

/** The hairline between index rows, as wide as the rows. */
export function IndexDivider() {
  const { colors } = useTheme();
  return <View style={{ backgroundColor: colors.line, height: 1 }} />;
}

function split(key: string): [number, number] {
  const [s, a] = key.split(":").map(Number);
  return [s, a];
}

export type JuzState = "done" | "late" | "today" | "todo";
const JUZ_SAID = {
  done: ", done in your Khatm plan",
  late: ", still waiting in your Khatm plan",
  today: ", today in your Khatm plan",
  todo: "",
} as const;

/** One juz (web Reader.tsx juz card). Web opens a juz page; that page is out
 *  of v1 scope on native, so the juz and its hizbs open the surah reader at
 *  their first verse. */
export const JuzRow = memo(
  ({
    juz,
    hizbs,
    nameOf,
    state = "todo",
  }: {
    juz: Division;
    hizbs: Division[];
    nameOf: (surah: number) => string;
    /** Where this juz is in the reader's 30-day Khatm plan. */
    state?: JuzState;
  }) => {
    const { colors } = useTheme();
    const [fs, fa] = split(juz.first);
    const [ls, la] = split(juz.last);
    const range = `${nameOf(fs)} ${fa} – ${nameOf(ls)} ${la}`;
    return (
      <View style={{ paddingBottom: 4, paddingTop: space.sm }}>
        <LinkPressable
          href={verseHref(fs, fa)}
          accessibilityLabel={`Juz ${juz.n}, ${range}${JUZ_SAID[state]}`}
          style={({ pressed }) => ({
            backgroundColor: pressed ? colors.indigoWash : "transparent",
            borderRadius: radius.md,
            marginHorizontal: -space.sm,
            paddingHorizontal: space.sm,
            paddingVertical: 4,
          })}
        >
          <View
            style={{ alignItems: "center", flexDirection: "row", gap: GAP }}
          >
            <Star label={juz.n} size={STAR} tone={state} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  fontFamily: fonts.readSemiBold,
                  fontSize: 17.5,
                  lineHeight: 24,
                }}
              >
                Juz {juz.n}
              </Text>
              <Text variant="muted" style={{ fontSize: 14, lineHeight: 20 }}>
                {range}
              </Text>
            </View>
          </View>
          {juz.opening ? (
            <ArabicText
              scale={0.7}
              numberOfLines={1}
              importantForAccessibility="no"
              style={{ marginLeft: STAR + GAP }}
            >
              {juz.opening}
            </ArabicText>
          ) : null}
        </LinkPressable>
        <View
          style={{
            flexDirection: "row",
            columnGap: space.lg,
            flexWrap: "wrap",
            marginLeft: STAR + GAP,
          }}
        >
          {hizbs.map((h) => {
            const [hs, ha] = split(h.first);
            return (
              <LinkPressable
                key={h.n}
                href={verseHref(hs, ha)}
                accessibilityLabel={`Hizb ${h.n}`}
                style={({ pressed }) => ({
                  justifyContent: "center",
                  minHeight: 44,
                  minWidth: 44,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text
                  style={{
                    color: colors.indigo,
                    fontSize: 15.5,
                    lineHeight: 21,
                  }}
                >
                  Hizb {h.n}
                </Text>
              </LinkPressable>
            );
          })}
        </View>
      </View>
    );
  }
);
