// The Tadabbur tab: the surah picker (web: the "By surah" half of
// pages/Sessions.tsx). Home's "Choose another surah" lands here too.
import { loadSurahs } from "@mindfulverse/core/data";
import { surahMarks, surahVerses } from "@mindfulverse/core/progress";
import type { SurahMark } from "@mindfulverse/core/progress";
import type { SurahMeta } from "@mindfulverse/core/types";
import { useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SearchIcon } from "../../src/components/Search/SearchIcon";
import {
  HEADING_MAX_SCALE,
  pageHeading,
  wordActions,
} from "../../src/components/Tadabbur/layout";
import { LineField } from "../../src/components/Tadabbur/LineField";
import { fonts, space, useTheme } from "../../src/theme";
import {
  Button,
  LinkPressable,
  Star,
  surahTone,
  Text,
  StatusBarSpace,
} from "../../src/ui";
import { ChevronIcon } from "../../src/ui/icons";

type Status = "loading" | "ready" | "error";

const readProgress = () => ({
  marks: surahMarks(),
  verses: surahVerses(),
});

/** What a row's star shows, in words. */
const SPOKEN = {
  current: ", in progress",
  done: "",
  started: ", begun",
} as const;

const PickerRow = memo(
  ({
    surah,
    pondered,
    mark,
  }: {
    surah: SurahMeta;
    pondered: number | null;
    mark: SurahMark | undefined;
  }) => {
    const { colors } = useTheme();
    let place = "";
    if (mark === "done") {
      place = ", finished";
    } else if (pondered !== null) {
      place = `, at verse ${pondered}`;
    }
    const detail = `${surah.ayahCount} verses${place}`;
    return (
      <LinkPressable
        href={{
          params: { surah: String(surah.number) },
          pathname: "/tadabbur/[surah]",
        }}
        accessibilityLabel={`Surah ${surah.number}, ${surah.name}, ${detail}${mark ? SPOKEN[mark] : ""}`}
        style={({ pressed }) => ({
          alignItems: "center",
          backgroundColor: pressed ? colors.indigoWash : "transparent",
          borderBottomColor: colors.line,
          borderBottomWidth: 1,
          flexDirection: "row",
          gap: 14,
          minHeight: 68,
          paddingVertical: 10,
        })}
      >
        <Star label={surah.number} size={42} tone={surahTone(mark)} />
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
            {detail}
          </Text>
        </View>
        <ChevronIcon color={colors.inkFaint} />
      </LinkPressable>
    );
  }
);

export default function TadabburPicker() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState(readProgress);

  // Progress changes inside the tadabbur screen; re-read it on return. One
  // read per visit, not one per row.
  useFocusEffect(useCallback(() => setProgress(readProgress()), []));

  useEffect(() => {
    let active = true;
    setStatus("loading");
    loadSurahs()
      .then((list) => {
        if (active) {
          setSurahs(list);
          setStatus("ready");
        }
      })
      .catch(() => active && setStatus("error"));
    return () => {
      active = false;
    };
  }, [attempt]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return surahs;
    }
    return surahs.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.number) === q
    );
  }, [surahs, query]);

  const header = (
    <View style={{ gap: space.md }}>
      <View>
        <Text
          variant="h1"
          maxFontSizeMultiplier={HEADING_MAX_SCALE}
          style={pageHeading}
        >
          Tadabbur
        </Text>
        <Text variant="soft" style={{ fontSize: 16, lineHeight: 24 }}>
          Its background, then verse by verse.
        </Text>
      </View>
      {status === "ready" ? (
        <LineField
          icon={<SearchIcon color={colors.inkFaint} size={20} />}
          minHeight={48}
          value={query}
          onChangeText={setQuery}
          placeholder="Find a surah by name or number"
          accessibilityLabel="Find a surah by name or number"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
      ) : null}
    </View>
  );

  let empty: ReactElement;
  if (status === "loading") {
    empty = (
      <View
        style={{
          alignItems: "center",
          flexDirection: "row",
          gap: space.sm,
          paddingTop: space.md,
        }}
        accessible
        accessibilityLabel="Gathering the surahs"
        accessibilityLiveRegion="polite"
      >
        <ActivityIndicator color={colors.indigo} />
        <Text variant="muted">Gathering the surahs…</Text>
      </View>
    );
  } else if (status === "error") {
    empty = (
      <View style={{ gap: space.sm, paddingTop: space.md }}>
        <Text variant="soft">The surahs aren’t available right now.</Text>
        <View style={wordActions}>
          <Button
            kind="ghost"
            title="Try again"
            onPress={() => setAttempt((n) => n + 1)}
          />
        </View>
      </View>
    );
  } else {
    empty = (
      <Text variant="muted" style={{ paddingTop: space.md }}>
        No surah matches that.
      </Text>
    );
  }

  return (
    <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
      <StatusBarSpace />
      <FlatList
        data={status === "ready" ? filtered : []}
        extraData={progress}
        keyExtractor={(s) => String(s.number)}
        renderItem={({ item }) => (
          <PickerRow
            surah={item}
            mark={progress.marks.get(item.number)}
            pondered={progress.verses.get(item.number) ?? null}
          />
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        initialNumToRender={12}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingBottom: insets.bottom + space.xxl,
          paddingHorizontal: space.lg,
          paddingTop: space.lg,
        }}
      />
    </View>
  );
}
