// Web's TafsirGroup: above a text that covers several verses, how many it
// covers and the verses themselves.
import { loadSurahAyahs } from "@mindfulverse/core/data";
import { toArabicDigits } from "@mindfulverse/core/divisions";
import { tafsirGroup, tafsirReadingLine } from "@mindfulverse/core/tafsirGroup";
import type { Ayah } from "@mindfulverse/core/types";
import { useEffect, useState } from "react";
import { Text as RNText, View } from "react-native";

import { fonts, radius, space, useTheme } from "../../theme";
import { ArabicText, Text } from "../../ui";

/** The verses explained together with this one. Just the verse itself until
 *  its surah is read, or if it can't be. */
export function useTafsirGroup(ayah: Ayah, indexed: readonly number[]): Ayah[] {
  const [surah, setSurah] = useState<Ayah[]>([]);

  useEffect(() => {
    let live = true;
    setSurah([]);
    const load = async () => {
      try {
        const all = await loadSurahAyahs(ayah.surah);
        if (live) {
          setSurah(all);
        }
      } catch {
        /* the commentary still reads on its own */
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [ayah.surah]);

  return surah.length === 0 ? [ayah] : tafsirGroup(indexed, surah, ayah.ayah);
}

/** Says which verses a text covers: "You are reading the tafsir of 4 ayat…". */
export function TafsirLine({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignSelf: "stretch",
        backgroundColor: colors.indigoWash,
        borderRadius: radius.md,
        paddingHorizontal: space.md,
        paddingVertical: 11,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ color: colors.indigo, fontFamily: fonts.readMedium }}
      >
        {children}
      </Text>
    </View>
  );
}

export function TafsirGroup({ group }: { group: Ayah[] }) {
  const { colors } = useTheme();
  const line = tafsirReadingLine(group);
  if (!line) {
    return null;
  }
  return (
    <View style={{ alignSelf: "stretch", gap: space.sm }}>
      <TafsirLine>{line}</TafsirLine>
      <ArabicText selectable accessibilityLanguage="ar" scale={0.85}>
        {group.map((a) => (
          <RNText key={a.verseKey}>
            {a.arabic}
            {"\u00A0"}
            <RNText style={{ color: colors.indigo }}>
              {toArabicDigits(a.ayah)}
            </RNText>{" "}
          </RNText>
        ))}
      </ArabicText>
    </View>
  );
}
