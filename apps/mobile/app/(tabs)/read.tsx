import { loadDivisions, loadSurahs } from "@mindfulverse/core/data";
import { getKhatm } from "@mindfulverse/core/khatm";
import { continueReading, getLastRead } from "@mindfulverse/core/progress";
import type { LastRead } from "@mindfulverse/core/progress";
import type { Division, SurahMeta } from "@mindfulverse/core/types";
// Read tab — port of apps/web/src/pages/Reader.tsx: continue-reading card,
// Surah / Juz browse, search by name or number.
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { ActivityIndicator, FlatList, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IndexDivider,
  JuzRow,
  SurahRow,
  verseHref,
} from "../../src/components/Reader/IndexRows";
import { Segmented } from "../../src/components/Reader/Segmented";
import { SearchIcon } from "../../src/components/Search/SearchIcon";
import { fonts, radius, space, useTheme } from "../../src/theme";
import {
  AdireCloth,
  Card,
  LinkPressable,
  Text,
  TopBand,
  useOnCloth,
} from "../../src/ui";
import { ChevronIcon } from "../../src/ui/icons";

type Status = "loading" | "ready" | "error";
type Tab = "surah" | "juz";

export default function Read() {
  const { colors } = useTheme();
  const cloth = useOnCloth();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === "juz" ? "juz" : "surah");
  // This tab stays mounted, so a later link to the juz list must switch it.
  useEffect(() => {
    if (params.tab === "juz") {
      setTab("juz");
    }
  }, [params.tab]);

  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [query, setQuery] = useState("");
  const [juzList, setJuzList] = useState<Division[]>([]);
  const [hizbList, setHizbList] = useState<Division[]>([]);
  const [juzFailed, setJuzFailed] = useState(false);

  // Progress isn't reactive: re-read whenever the tab regains focus.
  const [lastRead, setLastRead] = useState<LastRead | null>(getLastRead);
  const [khatm, setKhatm] = useState(() => getKhatm() !== null);
  useFocusEffect(
    useCallback(() => {
      setLastRead(getLastRead());
      setKhatm(getKhatm() !== null);
    }, [])
  );

  useEffect(() => {
    let active = true;
    setStatus("loading");
    loadSurahs()
      .then((data) => {
        if (!active) {
          return;
        }
        setSurahs(data);
        setStatus("ready");
      })
      .catch(() => active && setStatus("error"));
    return () => {
      active = false;
    };
  }, []);

  // divisions.json loads the first time the Juz tab opens (web: on mount).
  const wantJuz = tab === "juz";
  useEffect(() => {
    if (!wantJuz || juzList.length > 0) {
      return;
    }
    let active = true;
    setJuzFailed(false);
    loadDivisions()
      .then((d) => {
        if (!active) {
          return;
        }
        setJuzList(d.juz);
        setHizbList(d.hizb);
      })
      .catch(() => active && setJuzFailed(true));
    return () => {
      active = false;
    };
  }, [wantJuz, juzList.length]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return surahs;
    }
    return surahs.filter(
      (s) => s.name.toLowerCase().includes(q) || String(s.number).includes(q)
    );
  }, [surahs, query]);

  const names = useMemo(
    () => new Map(surahs.map((s) => [s.number, s.name])),
    [surahs]
  );
  const nameOf = useCallback(
    (s: number) => names.get(s) ?? `Surah ${s}`,
    [names]
  );

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.md }}>
      <View
        style={{
          alignItems: "flex-start",
          flexDirection: "row",
          gap: space.sm,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text variant="h1">The Qur’an</Text>
          <Text variant="muted">Browse by surah or by juz.</Text>
        </View>
        <LinkPressable
          href="/search"
          accessibilityRole="button"
          accessibilityLabel="Search"
          accessibilityHint="Search the translation for a word"
          hitSlop={4}
          style={({ pressed }) => ({
            alignItems: "center",
            backgroundColor: pressed ? colors.indigoWash : "transparent",
            borderRadius: radius.md,
            height: 44,
            justifyContent: "center",
            marginRight: -space.sm,
            width: 44,
          })}
        >
          <SearchIcon color={colors.indigo} />
        </LinkPressable>
      </View>

      {lastRead ? (
        <LinkPressable
          href={verseHref(lastRead.surah, lastRead.ayah)}
          accessibilityLabel={continueReading(lastRead, nameOf(lastRead.surah))}
          style={({ pressed }) => ({
            transform: [{ scale: pressed ? 0.98 : 1 }],
          })}
        >
          <AdireCloth
            style={{
              alignItems: "center",
              flexDirection: "row",
              gap: space.md,
              padding: space.lg,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: cloth.strong,
                  fontFamily: fonts.readSemiBold,
                  fontSize: 20,
                  lineHeight: 27,
                }}
              >
                {continueReading(lastRead, nameOf(lastRead.surah))}
              </Text>
            </View>
            <ChevronIcon color={cloth.strong} size={22} />
          </AdireCloth>
        </LinkPressable>
      ) : null}

      <LinkPressable
        href="/khatm"
        accessibilityRole="button"
        accessibilityHint="Finish the Qur’an in 30 days, a juz a day, or in 7 days, a manzil a day"
        style={({ pressed }) => ({
          alignItems: "center",
          flexDirection: "row",
          gap: space.sm,
          minHeight: 44,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text
          style={{
            color: colors.indigo,
            flex: 1,
            fontFamily: fonts.readSemiBold,
          }}
        >
          {khatm ? "Your Khatm plan" : "Start a Khatm plan"}
        </Text>
        <ChevronIcon color={colors.indigo} />
      </LinkPressable>

      <View style={{ alignItems: "flex-start" }}>
        <Segmented<Tab>
          accessibilityLabel="Browse by"
          value={tab}
          onChange={setTab}
          options={[
            {
              accessibilityLabel: "Browse by surah",
              key: "surah",
              label: "Surah",
            },
            { accessibilityLabel: "Browse by juz", key: "juz", label: "Juz" },
          ]}
        />
      </View>

      {tab === "surah" && status === "ready" ? (
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by name or number…"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel="Search surahs"
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={{
            backgroundColor: colors.cottonRaised,
            borderColor: colors.line,
            borderRadius: radius.md,
            borderWidth: 1,
            color: colors.ink,
            fontFamily: fonts.read,
            fontSize: 17,
            paddingHorizontal: 14,
            paddingVertical: 12,
          }}
        />
      ) : null}
    </View>
  );

  const contentStyle = {
    paddingBottom: insets.bottom + space.xxl,
    paddingHorizontal: space.lg,
    paddingTop: space.lg,
  };

  let empty: ReactElement | null = null;
  if (tab === "surah") {
    if (status === "loading") {
      empty = <Loading label="Loading surahs…" />;
    } else if (status === "error") {
      empty = (
        <Card>
          <Text variant="muted">
            Content is being prepared. Please check back soon.
          </Text>
        </Card>
      );
    } else {
      empty = <Text variant="muted">No surahs match “{query}”.</Text>;
    }
  } else if (juzFailed) {
    empty = (
      <Card>
        <Text variant="muted">Juz browsing isn’t available right now.</Text>
      </Card>
    );
  } else {
    empty = <Loading label="Loading juz…" />;
  }

  return (
    <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
      <TopBand />
      {tab === "surah" ? (
        <FlatList
          key="surah"
          data={status === "ready" ? filtered : []}
          keyExtractor={(s) => String(s.number)}
          renderItem={({ item }) => <SurahRow surah={item} />}
          ItemSeparatorComponent={IndexDivider}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          initialNumToRender={12}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={contentStyle}
        />
      ) : (
        <FlatList
          key="juz"
          data={juzList}
          keyExtractor={(j) => String(j.n)}
          renderItem={({ item }) => (
            <JuzRow
              juz={item}
              hizbs={hizbList.filter(
                (h) => h.n === item.n * 2 - 1 || h.n === item.n * 2
              )}
              nameOf={nameOf}
            />
          )}
          ItemSeparatorComponent={IndexDivider}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          initialNumToRender={8}
          contentContainerStyle={contentStyle}
        />
      )}
    </View>
  );
}

function Loading({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: "center", flexDirection: "row", gap: space.sm }}>
      <ActivityIndicator color={colors.indigo} />
      <Text variant="muted">{label}</Text>
    </View>
  );
}
