// As-Sa'di's Arabic tafsir (web's SaadiText): his own words in a book Naskh,
// right to left, with the Qur'an he quotes in the verse indigo. At a surah's
// start the lines that introduce it ("وهي مكية") come first, quieter. The
// text is shown exactly as the data has it.
import { quoteParts } from "@mindfulverse/core/saadiRuns";
import { SAADI_CREDIT } from "@mindfulverse/core/tafsirCredit";
import type { SaadiEntry, SaadiRun } from "@mindfulverse/core/types";
import { useState } from "react";
import { Text as RNText, View } from "react-native";

import { fonts, space, type as scale, useTheme } from "../../theme";
import { Text } from "../../ui";
import { excerptCount } from "../Sessions/logic";
import { ActionLink } from "./ActionLink";

// "{43 ـ 50}": the verses the next part explains. Set smaller than web's
// 0.8em: Latin figures stand taller than Naskh letters.
const VERSE_NUMBERS_SIZE = 0.75;

// Right to left on both systems with no mark added to the text, so a copy
// holds only the tafsir's own letters. iOS reads writingDirection. Android
// lays a paragraph out by its first strong letter (RN 0.88 builds every
// StaticLayout with FIRSTSTRONG_LTR), and every paragraph of the data has an
// Arabic letter or a tatweel before any Latin one; "{1}" and "* * *" hold
// none, so they never decide it. textAlign keeps "* * *" on the right too.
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
      {runs.map((run, j) => {
        if (typeof run === "string") {
          return <RNText key={j}>{run}</RNText>;
        }
        return quoteParts(run[0]).map((part, p) => (
          <RNText
            key={`${j}-${p}`}
            style={
              part.verses
                ? {
                    color: colors.indigo,
                    fontFamily: fonts.readSemiBold,
                    fontSize: size * VERSE_NUMBERS_SIZE,
                  }
                : { color: colors.indigo }
            }
          >
            {part.text}
          </RNText>
        ));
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
