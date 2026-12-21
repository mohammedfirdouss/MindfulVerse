// The surah's background text (Maududi's introduction), as fold-out sections:
// why it was revealed first, then every other section in source order. Each
// opens on its own, so a reader can go straight to the part they want without
// scrolling past the rest. A section with no heading shows its text open.
import {
  INTRO_CREDIT,
  introSections,
  isIntroHeading,
} from "@mindfulverse/core/surahIntro";
import { useMemo } from "react";
import { View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Text } from "../../ui";
import { Fold } from "./Fold";

export function InfoText({ text }: { text: string }) {
  const { colors } = useTheme();
  const sections = useMemo(() => introSections(text), [text]);

  return (
    <View style={{ gap: space.sm }}>
      <Text variant="eyebrow" accessibilityRole="header">
        About this surah
      </Text>
      <View>
        {sections.map((s, i) =>
          s.heading === null ? (
            <View
              key={i}
              style={{ gap: space.sm + 2, paddingBottom: space.sm }}
            >
              {s.paragraphs.map((p, j) => (
                <Text key={j} variant="soft">
                  {p}
                </Text>
              ))}
            </View>
          ) : (
            <Fold key={i} title={s.heading}>
              {s.paragraphs.map((p, j) =>
                isIntroHeading(p) ? (
                  <Text
                    key={j}
                    accessibilityRole="header"
                    style={{
                      color: colors.indigoDeep,
                      fontFamily: fonts.readSemiBold,
                    }}
                  >
                    {p}
                  </Text>
                ) : (
                  <Text key={j} variant="soft" selectable>
                    {p}
                  </Text>
                )
              )}
            </Fold>
          )
        )}
      </View>
      <View
        style={{
          borderTopColor: colors.line,
          borderTopWidth: 1,
          marginTop: -space.sm,
          paddingTop: 10,
        }}
      >
        <Text variant="muted" style={{ fontSize: 14, lineHeight: 21 }}>
          {INTRO_CREDIT}
        </Text>
      </View>
    </View>
  );
}
