// "The surah in brief": the whole surah in Al-Mukhtasar's short explanations,
// grouped by its titled passages. Folded at every level, so even Al-Baqarah
// stays a short list until a reader opens a passage. Every word is the
// sources' own. If the data can't load, nothing shows: it never blocks.
import { BRIEF_CREDIT } from "@mindfulverse/core/brief";
import { surahPassages } from "@mindfulverse/core/circlePortion";
import { loadSurahBrief, loadThemes } from "@mindfulverse/core/data";
import {
  explanationRange,
  IN_BRIEF_HEADING,
  IN_BRIEF_LEAD,
  PASSAGE_CREDIT,
  surahInBrief,
} from "@mindfulverse/core/surahInBrief";
import type {
  BriefExplanation,
  BriefPassage,
} from "@mindfulverse/core/surahInBrief";
import { passageRange } from "@mindfulverse/core/surahReflection";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { radius, space, useTheme } from "../../theme";
import { Text } from "../../ui";
import { Fold } from "./Fold";

/** Label an explanation with its verses unless it covers the whole passage. */
function showRange(p: BriefPassage, e: BriefExplanation): boolean {
  return !(e.from === p.from && e.to === p.to);
}

export function SurahInBrief({
  surah,
  ayahCount,
}: {
  surah: number;
  ayahCount: number;
}) {
  const { colors } = useTheme();
  const [passages, setPassages] = useState<BriefPassage[] | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([loadThemes(), loadSurahBrief(surah)])
      .then(([themes, brief]) => {
        if (active) {
          setPassages(
            surahInBrief(surahPassages(themes, surah), brief, ayahCount)
          );
        }
      })
      .catch(() => {
        if (active) {
          setPassages([]);
        }
      });
    return () => {
      active = false;
    };
  }, [surah, ayahCount]);

  if (!passages || passages.length === 0) {
    return null;
  }

  return (
    <View
      style={{
        backgroundColor: colors.cottonRaised,
        borderColor: colors.line,
        borderRadius: radius.md,
        borderWidth: 1,
        paddingHorizontal: space.lg,
        paddingVertical: space.xs,
      }}
    >
      <Fold
        bare
        title={IN_BRIEF_HEADING}
        detail={`${passages.length} ${passages.length === 1 ? "passage" : "passages"}`}
        hint="Shows the surah passage by passage in short explanations"
      >
        <Text variant="muted" style={{ fontSize: 14.5 }}>
          {IN_BRIEF_LEAD}
        </Text>
        <View>
          {passages.map((p) => (
            <Fold
              key={`${p.from}-${p.to}`}
              detail={passageRange(p)}
              title={p.theme || "No title in the source"}
              muted={!p.theme}
            >
              {p.explanations.map((e) => (
                <View key={e.from} style={{ gap: space.xs }}>
                  {showRange(p, e) ? (
                    <Text
                      variant="muted"
                      style={{ fontSize: 14, lineHeight: 20 }}
                    >
                      {explanationRange(e)}
                    </Text>
                  ) : null}
                  {e.paragraphs.map((para, j) => (
                    <Text key={j} variant="soft" selectable>
                      {para}
                    </Text>
                  ))}
                </View>
              ))}
            </Fold>
          ))}
        </View>
        <Text variant="muted" style={{ fontSize: 14, lineHeight: 21 }}>
          {BRIEF_CREDIT}. {PASSAGE_CREDIT}
        </Text>
      </Fold>
    </View>
  );
}
