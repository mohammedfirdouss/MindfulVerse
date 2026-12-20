import {
  loadSurahAyahs,
  loadSurahs,
  parseVerseKey,
} from "@mindfulverse/core/data";
import { getEntries } from "@mindfulverse/core/journal";
import {
  buildJournalText,
  surahJournalSections,
} from "@mindfulverse/core/journalExport";
import { surahJournal, toLookInto } from "@mindfulverse/core/surahJournal";
import { onSyncStatus } from "@mindfulverse/core/sync/engine";
import type { Ayah } from "@mindfulverse/core/types";
// One surah's journal (web: pages/SurahJournal.tsx): the current intention,
// every "To look into" note (newest first, each opening its verse), each verse
// written on in verse order with its translation and entries, then check-ins
// on the surah. Save as PDF prints it and opens the share sheet.
import {
  router,
  Stack,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Share, View } from "react-native";

import {
  AlsoItem,
  IntentionQuote,
  LookIntoItem,
  VerseItem,
} from "../../../src/components/SurahJournal/PageParts";
import { buildSurahJournalHtml } from "../../../src/components/SurahJournal/pdfHtml";
import { shareJournalPdf } from "../../../src/components/SurahJournal/savePdf";
import { exportBaseName } from "../../../src/components/SurahJournal/sections";
import { surahPageLabel } from "../../../src/components/Tadabbur/intention";
import { parseSurahParam } from "../../../src/components/Tadabbur/logic";
import { SurahReflection } from "../../../src/components/Tadabbur/SurahReflection";
import { openTab } from "../../../src/openTab";
import { space, useTheme } from "../../../src/theme";
import {
  Button,
  CartoucheButton,
  Screen,
  SettingGroup,
  SettingRow,
  Star,
  Text,
} from "../../../src/ui";
import { FadeRise, useReducedMotion } from "../../../src/ui/FadeRise";
import { TadabburIcon } from "../../../src/ui/icons";

/** Set apart by space; each entry inside has its own thin line. */
const SECTION = { gap: space.md, marginTop: space.md } as const;

type Exporting = "pdf" | "txt" | null;

export default function SurahJournalScreen() {
  const { surah } = useLocalSearchParams<{ surah: string }>();
  return (
    <SurahJournalPage key={String(surah)} surah={parseSurahParam(surah)} />
  );
}

function SurahJournalPage({ surah }: { surah: number | null }) {
  const { colors } = useTheme();
  const reduce = useReducedMotion();
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [surahName, setSurahName] = useState<string | null>(null);
  const [exporting, setExporting] = useState<Exporting>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [entries, setEntries] = useState(getEntries);

  // Re-read on focus (an entry was just written) and when a sync lands.
  useFocusEffect(
    useCallback(() => {
      setEntries(getEntries());
    }, [])
  );
  useEffect(
    () =>
      onSyncStatus((s) => {
        if (s === "synced") {
          setEntries(getEntries());
        }
      }),
    []
  );

  const page = useMemo(
    () => (surah === null ? null : surahJournal(entries, surah)),
    [surah, entries]
  );

  useEffect(() => {
    if (surah === null) {
      return;
    }
    let active = true;
    loadSurahs()
      .then((list) => {
        if (active) {
          setSurahName(
            list.find((s) => s.number === surah)?.name ?? `Surah ${surah}`
          );
        }
      })
      .catch(() => {
        if (active) {
          setSurahName(`Surah ${surah}`);
        }
      });
    loadSurahAyahs(surah)
      .then((data) => {
        if (active) {
          setAyahs(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [surah]);

  const byKey = useMemo(
    () => new Map(ayahs.map((a) => [a.verseKey, a])),
    [ayahs]
  );

  if (surah === null || !page) {
    return (
      <Screen edges="bottom">
        <Stack.Screen options={{ title: "Journal" }} />
        <View style={{ gap: space.sm }}>
          <Text variant="h2">That surah isn’t here</Text>
          <Text variant="muted">That surah doesn’t exist.</Text>
          <View style={{ alignItems: "flex-start" }}>
            <Button
              kind="ghost"
              title="Back to your reflections"
              onPress={() => openTab(router, "/journal")}
            />
          </View>
        </View>
      </Screen>
    );
  }

  const name = surahName ?? `Surah ${surah}`;
  const research = toLookInto(page);
  const title = `My tadabbur on ${name}`;

  async function exportPage(kind: "pdf" | "txt") {
    if (exporting || !page) {
      return;
    }
    setExporting(kind);
    setExportError(null);
    try {
      const input = {
        sections: surahJournalSections(page, name, byKey),
        title,
      };
      await (kind === "pdf"
        ? shareJournalPdf(
            (fontCss) => buildSurahJournalHtml(input, fontCss),
            exportBaseName(name),
            title
          )
        : Share.share({
            message: buildJournalText(input),
            title: `MindfulVerse | ${title}`,
          }));
    } catch {
      setExportError(
        kind === "pdf"
          ? "Couldn’t make the PDF. Please try again, or use plain text."
          : "Couldn’t share your journal. Please try again."
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <Screen edges="bottom" avoidKeyboard>
      <Stack.Screen options={{ title: name }} />
      <FadeRise reduce={reduce} style={{ gap: space.md }}>
        <View>
          <Text variant="eyebrow">{name}</Text>
          <Text
            variant="h1"
            maxFontSizeMultiplier={1.6}
            style={{ fontSize: 30, lineHeight: 36 }}
          >
            {surahPageLabel(name)}
          </Text>
        </View>

        {page.isEmpty ? (
          <View style={{ gap: space.md }}>
            <Text variant="soft">{`Nothing written on ${name} yet.`}</Text>
            <SettingGroup>
              <SettingRow
                icon={TadabburIcon}
                title="Begin pondering"
                onPress={() =>
                  router.push({
                    params: { surah: String(surah) },
                    pathname: "/tadabbur/[surah]",
                  })
                }
              />
            </SettingGroup>
          </View>
        ) : (
          <>
            <View
              style={{
                alignItems: "center",
                flexDirection: "row",
                flexWrap: "wrap",
                columnGap: 10,
                rowGap: 4,
              }}
            >
              <CartoucheButton
                title={exporting === "pdf" ? "Making your PDF…" : "Save as PDF"}
                accessibilityHint="Makes a PDF of this page and opens the share sheet"
                busy={exporting === "pdf"}
                disabled={exporting !== null}
                onPress={() => void exportPage("pdf")}
              />
              <CartoucheButton
                second
                title="Plain text"
                accessibilityHint="Opens the share sheet with this page as plain text"
                busy={exporting === "txt"}
                disabled={exporting !== null}
                onPress={() => void exportPage("txt")}
              />
            </View>
            {exportError ? (
              <Text
                style={{ color: colors.kola }}
                accessibilityLiveRegion="assertive"
              >
                {exportError}
              </Text>
            ) : null}

            {page.intention ? (
              <View style={SECTION}>
                <Text variant="eyebrow" accessibilityRole="header">
                  My intention
                </Text>
                <IntentionQuote body={page.intention.body} />
              </View>
            ) : null}

            {page.reflections.length > 0 ? (
              <View style={SECTION}>
                <Text
                  variant="h2"
                  accessibilityRole="header"
                  style={{ fontSize: 19.5, lineHeight: 26 }}
                >
                  On the whole surah
                </Text>
                {page.reflections.map((item) => (
                  <VerseItem key={item.entry.id} item={item} />
                ))}
              </View>
            ) : null}

            {research.length > 0 ? (
              <View style={SECTION}>
                <Text
                  variant="h2"
                  accessibilityRole="header"
                  style={{ fontSize: 19.5, lineHeight: 26 }}
                >
                  To look into
                </Text>
                {research.map((r) => (
                  <LookIntoItem key={r.entryId} note={r} surah={surah} />
                ))}
              </View>
            ) : null}

            {page.verses.map((v) => {
              const ayah = byKey.get(v.verseKey);
              return (
                <View key={v.verseKey} style={SECTION}>
                  <View
                    accessible
                    accessibilityRole="header"
                    accessibilityLabel={`Verse ${v.verseKey}`}
                    style={{
                      alignItems: "center",
                      flexDirection: "row",
                      gap: 12,
                    }}
                  >
                    <Star
                      label={parseVerseKey(v.verseKey).ayah}
                      size={44}
                      tone="plain"
                    />
                    <Text variant="h2">{v.verseKey}</Text>
                  </View>
                  {ayah ? (
                    <Text variant="translation" selectable>
                      {ayah.translation}
                    </Text>
                  ) : null}
                  {v.items.map((item) => (
                    <VerseItem key={item.entry.id} item={item} />
                  ))}
                </View>
              );
            })}

            {page.also.length > 0 ? (
              <View style={SECTION}>
                <Text
                  variant="h2"
                  style={{ fontSize: 19.5, lineHeight: 26 }}
                >{`Also written on ${name}`}</Text>
                {page.also.map((e) => (
                  <AlsoItem key={e.id} entry={e} />
                ))}
              </View>
            ) : null}
          </>
        )}
        {ayahs.length > 0 ? (
          <SurahReflection
            key={surah}
            surah={surah}
            ayahCount={ayahs.length}
            onSaved={() => setEntries(getEntries())}
          />
        ) : null}
      </FadeRise>
    </Screen>
  );
}
