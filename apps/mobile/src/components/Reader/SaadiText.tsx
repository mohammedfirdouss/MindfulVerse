// As-Sa'di's Arabic tafsir (web's SaadiText): his own words in a book Naskh,
// right to left, with the Qur'an he quotes in the verse indigo. At a surah's
// start the lines that introduce it ("وهي مكية") come first, quieter. The
// text is shown exactly as the data has it.
import { SAADI_CREDIT } from "@mindfulverse/core/tafsirCredit";
import type { SaadiEntry, SaadiRun } from "@mindfulverse/core/types";
import { useState } from "react";
import { Platform, Text as RNText, View } from "react-native";

import { fonts, space, type as scale, useTheme } from "../../theme";
import { Text } from "../../ui";
import { excerptCount } from "../Sessions/logic";
import { ActionLink } from "./ActionLink";

// "{43 ـ 50}": the verses the next part explains, not a quote. Set smaller
// than web's 0.8em: Latin figures stand taller than Naskh letters.
const VERSE_NUMBERS_SIZE = 0.75;
// Quotes have Arabic letters. The tatweel (U+0640) in "{43 ـ 50}" sits inside
// the letter range, so it is let through.
const VERSE_NUMBERS = /^\{[^\u0621-\u063F\u0641-\u064A]*\}$/u;

// Android takes a paragraph's direction from its first strong letter, and a
// paragraph can open with "{1}". A right-to-left mark settles it; iOS reads
// writingDirection instead.
const RTL_MARK = Platform.OS === "android" ? "\u200F" : "";

function SaadiParagraph({
  runs,
  intro = false,
  k,
}: {
  runs: SaadiRun[];
  intro?: boolean;
  k: number;
}) {
  const { colors } = useTheme();
  const size = scale.arabicProse.fontSize * k * (intro ? 0.9 : 1);
  return (
    <RNText
      selectable
      accessibilityLanguage="ar"
      style={{
        color: intro ? colors.inkSoft : colors.ink,
        fontFamily: fonts.arabicText,
        fontSize: size,
        lineHeight: scale.arabicProse.lineHeight * k * (intro ? 0.9 : 1),
        textAlign: "right",
        writingDirection: "rtl",
      }}
    >
      {RTL_MARK}
      {runs.map((run, j) => {
        if (typeof run === "string") {
          return <RNText key={j}>{run}</RNText>;
        }
        const [quote] = run;
        const isVerses = VERSE_NUMBERS.test(quote);
        return (
          <RNText
            key={j}
            style={
              isVerses
                ? {
                    color: colors.indigo,
                    fontFamily: fonts.readSemiBold,
                    fontSize: size * VERSE_NUMBERS_SIZE,
                  }
                : { color: colors.indigo }
            }
          >
            {quote}
          </RNText>
        );
      })}
    </RNText>
  );
}

const runText = (run: SaadiRun) => (typeof run === "string" ? run : run[0]);

/** With `excerpt`, whole paragraphs up to the session's excerpt length, the
 *  rest one tap away; never cut mid-paragraph. */
export function SaadiText({
  entry,
  excerpt = false,
  scale: k = 1,
}: {
  entry: SaadiEntry;
  excerpt?: boolean;
  /** The reader's size, as for the verse. */
  scale?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const count = excerpt
    ? excerptCount(entry.text.map((runs) => runs.map(runText).join("")))
    : entry.text.length;
  const cut = count < entry.text.length && !expanded;
  const shown = cut ? entry.text.slice(0, count) : entry.text;
  return (
    <View style={{ alignSelf: "stretch", gap: space.sm + 4 }}>
      {entry.intro?.map((runs, i) => (
        <SaadiParagraph key={`intro-${i}`} intro k={k} runs={runs} />
      ))}
      {shown.map((runs, i) => (
        <SaadiParagraph key={i} k={k} runs={runs} />
      ))}
      {cut ? (
        <ActionLink
          title="Read the full commentary"
          onPress={() => setExpanded(true)}
          style={{ justifyContent: "center", minHeight: 44 }}
        />
      ) : null}
    </View>
  );
}

export function SaadiCredit() {
  return (
    <Text variant="muted" style={{ fontSize: 13.5, lineHeight: 20 }}>
      {SAADI_CREDIT}
    </Text>
  );
}
