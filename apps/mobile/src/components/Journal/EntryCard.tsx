import { parseVerseKey } from "@mindfulverse/core/data";
import { formatDate } from "@mindfulverse/core/journalExport";
import {
  feelingOnlyDraft,
  shownPrompt,
  viewReflection,
} from "@mindfulverse/core/reflectionView";
import type { Ayah, JournalEntry } from "@mindfulverse/core/types";
// One reflection (web Journal.tsx EntryCard): the words first, then the verse
// they were written about, and a quiet delete that confirms with Alert.alert
// instead of web's inline "Yes, delete / Keep".
import { Alert, Pressable, View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { ArabicText, LinkPressable, Star, Text } from "../../ui";
import { entryVerseKey } from "./journalText";
import { ReflectionCard, ReflectionText } from "./ReflectionText";

// Web's 1.25rem, or 1.5rem when the verse leads, against .arabic's 1.9rem.
const VERSE_ARABIC = 1.25 / 1.9;
const LEAD_ARABIC = 1.5 / 1.9;

const VERSE_STAR = 38;

function EntryVerse({
  verseKey,
  ayah,
  lead,
}: {
  verseKey: string;
  ayah: Ayah;
  lead: boolean;
}) {
  const { surah, ayah: n } = parseVerseKey(verseKey);
  return (
    <LinkPressable
      href={{
        params: { surah: String(surah), v: String(n) },
        pathname: "/read/[surah]",
      }}
      accessibilityLabel={`Verse ${verseKey}: ${ayah.translation}. Open in the reader.`}
      style={({ pressed }) => ({
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <ArabicText scale={lead ? LEAD_ARABIC : VERSE_ARABIC}>
        {ayah.arabic}
      </ArabicText>
      <Text
        variant="translation"
        style={{ fontSize: 16, lineHeight: 26, marginTop: 4 }}
      >
        {ayah.translation}
      </Text>
    </LinkPressable>
  );
}

export function EntryCard({
  entry,
  verses,
  sessionTitles,
  onDelete,
}: {
  entry: JournalEntry;
  verses: Map<string, Ayah>;
  sessionTitles: Map<string, string>;
  onDelete: (id: string) => void;
}) {
  const { colors } = useTheme();
  const verseRef = entryVerseKey(entry);
  const verse = verseRef ? verses.get(verseRef) : undefined;
  const sessionRef =
    entry.context?.kind === "session" && entry.context.ref
      ? entry.context.ref
      : null;

  function confirmDelete() {
    Alert.alert("Delete this reflection?", undefined, [
      { style: "cancel", text: "Keep" },
      {
        onPress: () => onDelete(entry.id),
        style: "destructive",
        text: "Yes, delete",
      },
    ]);
  }

  const prompt = shownPrompt(entry);
  // Only feelings so far: the verse leads, with a way to say more.
  const addWordsTo =
    verseRef && feelingOnlyDraft(entry) ? parseVerseKey(verseRef) : null;
  const verseBlock =
    verseRef && verse ? (
      <EntryVerse verseKey={verseRef} ayah={verse} lead={addWordsTo !== null} />
    ) : null;

  return (
    <ReflectionCard>
      <View
        style={{
          alignItems: "center",
          columnGap: 12,
          flexDirection: "row",
          flexWrap: "wrap",
        }}
      >
        {verseRef ? (
          // The verse is read out beside the date.
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Star
              label={parseVerseKey(verseRef).ayah}
              size={VERSE_STAR}
              tone="plain"
            />
          </View>
        ) : null}
        <Text
          variant="muted"
          style={{
            flexGrow: 1,
            flexShrink: 1,
            fontSize: 14.5,
            lineHeight: 21,
          }}
        >
          {formatDate(entry.createdAt)}
        </Text>
        {verseRef ? (
          <Text
            variant="soft"
            style={{
              fontFamily: fonts.readMedium,
              fontSize: 14.5,
              lineHeight: 21,
            }}
          >
            {verseRef}
          </Text>
        ) : null}
      </View>
      {sessionRef ? (
        <LinkPressable
          href={{ params: { id: sessionRef }, pathname: "/sessions/[id]" }}
          hitSlop={12}
        >
          <Text variant="eyebrow">
            From the session “{sessionTitles.get(sessionRef) ?? sessionRef}”
          </Text>
        </LinkPressable>
      ) : null}
      {prompt ? (
        <Text variant="muted" style={{ fontSize: 14.5, lineHeight: 21 }}>
          {prompt}
        </Text>
      ) : null}
      {addWordsTo ? verseBlock : null}
      <ReflectionText view={viewReflection(entry.body)} />
      {addWordsTo ? null : verseBlock}
      <View
        style={{
          alignItems: "center",
          columnGap: space.md,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        {addWordsTo ? (
          <LinkPressable
            href={{
              params: {
                edit: entry.id,
                surah: String(addWordsTo.surah),
                v: String(addWordsTo.ayah),
              },
              pathname: "/tadabbur/[surah]",
            }}
            style={({ pressed }) => ({
              justifyContent: "center",
              minHeight: 44,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text
              style={{
                color: colors.indigo,
                fontFamily: fonts.readMedium,
                fontSize: 16,
                lineHeight: 24,
              }}
            >
              Add a few words
            </Text>
          </LinkPressable>
        ) : (
          <View />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete this reflection"
          onPress={confirmDelete}
          hitSlop={space.sm}
          style={({ pressed }) => ({
            justifyContent: "center",
            minHeight: 44,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text style={{ color: colors.kola, fontSize: 15, lineHeight: 22 }}>
            Delete
          </Text>
        </Pressable>
      </View>
    </ReflectionCard>
  );
}
