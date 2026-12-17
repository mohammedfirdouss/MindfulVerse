import { parseVerseKey } from "@mindfulverse/core/data";
import type { Ayah, JournalEntry } from "@mindfulverse/core/types";
// One reflection (web Journal.tsx EntryCard): date, the verse it was written
// about, the session it came from, prompt, body, and a quiet delete that
// confirms with Alert.alert instead of web's inline "Yes, delete / Keep".
import { Alert, Pressable, View } from "react-native";

import { space, useTheme } from "../../theme";
import { ArabicText, Card, LinkPressable, Text } from "../../ui";
import { entryVerseKey, formatDate } from "./journalText";

// Web shows the entry's verse at 1.35rem against .arabic's 1.9rem.
const ENTRY_ARABIC = 1.35 / 1.9;

function EntryVerse({ verseKey, ayah }: { verseKey: string; ayah: Ayah }) {
  const { colors } = useTheme();
  const { surah, ayah: n } = parseVerseKey(verseKey);
  return (
    <LinkPressable
      href={{
        params: { surah: String(surah), v: String(n) },
        pathname: "/read/[surah]",
      }}
      accessibilityLabel={`Verse ${verseKey}: ${ayah.translation}. Open in the reader.`}
      style={({ pressed }) => ({
        borderLeftColor: colors.indigoWash,
        borderLeftWidth: 3,
        opacity: pressed ? 0.7 : 1,
        paddingLeft: 14,
      })}
    >
      <ArabicText scale={ENTRY_ARABIC}>{ayah.arabic}</ArabicText>
      <Text
        variant="soft"
        style={{ fontSize: 16.2, lineHeight: 25, marginTop: 4 }}
      >
        {ayah.translation}
      </Text>
      <Text variant="eyebrow" style={{ marginTop: 4 }}>
        {verseKey}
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

  return (
    <Card>
      <Text variant="muted" style={{ fontSize: 13.6, lineHeight: 20 }}>
        {formatDate(entry.createdAt)}
      </Text>
      {verseRef && verse ? (
        <EntryVerse verseKey={verseRef} ayah={verse} />
      ) : null}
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
      {entry.prompt ? (
        <Text style={{ color: colors.inkSoft, fontStyle: "italic" }}>
          {entry.prompt}
        </Text>
      ) : null}
      <Text selectable>{entry.body}</Text>
      <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete this reflection"
          onPress={confirmDelete}
          hitSlop={space.sm}
          style={({ pressed }) => ({
            opacity: pressed ? 0.6 : 1,
            paddingVertical: space.xs,
          })}
        >
          <Text style={{ color: colors.kola, fontSize: 14.5, lineHeight: 22 }}>
            Delete
          </Text>
        </Pressable>
      </View>
    </Card>
  );
}
