import { loadDivisions, loadSurahs } from "@mindfulverse/core/data";
import { isManzilPlan } from "@mindfulverse/core/khatm";
import {
  continueReading,
  getLastRead,
  surahMarks,
} from "@mindfulverse/core/progress";
import type { LastRead } from "@mindfulverse/core/progress";
import type { Division, SurahMeta } from "@mindfulverse/core/types";
// Read tab — port of apps/web/src/pages/Reader.tsx: a continue-reading button,
// Surah / Juz browse, search by name or number.
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { ActivityIndicator, FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { partState } from "../../src/components/Khatm/khatmModel";
import { useKhatm } from "../../src/components/Khatm/useKhatm";
import {
  IndexDivider,
  JuzRow,
  SurahRow,
  verseHref,
} from "../../src/components/Reader/IndexRows";
import type { JuzState } from "../../src/components/Reader/IndexRows";
import { LineInput } from "../../src/components/Reader/LineInput";
import { Segmented } from "../../src/components/Reader/Segmented";
import { SearchIcon } from "../../src/components/Search/SearchIcon";
import { fonts, radius, space, useTheme } from "../../src/theme";
import {
  CartoucheButton,
  LinkPressable,
  Text,
  StatusBarSpace,
} from "../../src/ui";
import { ChevronIcon } from "../../src/ui/icons";

type Status = "loading" | "ready" | "error";
type Tab = "surah" | "juz";

const note = { paddingTop: space.md } as const;

export default function Read() {
  const { colors } = useTheme();
  const router = useRouter();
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
  const [marks, setMarks] = useState(surahMarks);
  const { day, plan } = useKhatm();
  useFocusEffect(
    useCallback(() => {
      setLastRead(getLastRead());
      setMarks(surahMarks());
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

  const juzState = (n: number): JuzState => {
    if (!plan || isManzilPlan(plan)) {
      return "todo";
    }
    return partState(plan, n, day);
  };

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
    <View style={{ gap: space.sm }}>
      <View
        style={{
          alignItems: "flex-start",
          flexDirection: "row",
          gap: space.sm,
          paddingBottom: space.xs,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text
            variant="h1"
            maxFontSizeMultiplier={1.6}
            style={{ fontSize: 30, letterSpacing: -0.6, lineHeight: 36 }}
          >
            The Qur’an
          </Text>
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
        <CartoucheButton
          accessibilityRole="link"
          title={continueReading(lastRead, nameOf(lastRead.surah))}
          onPress={() => router.push(verseHref(lastRead.surah, lastRead.ayah))}
        />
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
          {plan ? "Your Khatm plan" : "Start a Khatm plan"}
        </Text>
        <ChevronIcon color={colors.indigo} />
      </LinkPressable>

      <View>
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
        {tab === "surah" && status === "ready" ? (
          <LineInput
            search
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name or number…"
            accessibilityLabel="Search surahs"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            boxStyle={{ marginTop: space.xs }}
          />
        ) : null}
      </View>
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
        <Text variant="muted" style={note}>
          Content is being prepared. Please check back soon.
        </Text>
      );
    } else {
      empty = (
        <Text variant="muted" style={note}>
          No surahs match “{query}”.
        </Text>
      );
    }
  } else if (juzFailed) {
    empty = (
      <Text variant="muted" style={note}>
        Juz browsing isn’t available right now.
      </Text>
    );
  } else {
    empty = <Loading label="Loading juz…" />;
  }

  return (
    <View style={{ backgroundColor: colors.cotton, flex: 1 }}>
      <StatusBarSpace />
      {tab === "surah" ? (
        <FlatList
          key="surah"
          data={status === "ready" ? filtered : []}
          keyExtractor={(s) => String(s.number)}
          renderItem={({ item }) => (
            <SurahRow
              finished={marks.get(item.number) === "done"}
              lastRead={lastRead?.surah === item.number}
              surah={item}
            />
          )}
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
              state={juzState(item.n)}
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
    <View
      style={[
        note,
        { alignItems: "center", flexDirection: "row", gap: space.sm },
      ]}
    >
      <ActivityIndicator color={colors.indigo} />
      <Text variant="muted">{label}</Text>
    </View>
  );
}
