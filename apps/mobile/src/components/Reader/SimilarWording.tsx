import {
  loadAyahsByKeys,
  loadSimilarVerses,
  loadSurahs,
} from "@mindfulverse/core/data";
import { verseReference } from "@mindfulverse/core/relatedVerses";
import {
  markShared,
  similarShowAll,
  similarTo,
  SIMILAR_CREDIT,
  SIMILAR_HEADING,
  SIMILAR_SHOWN,
} from "@mindfulverse/core/similar";
import type { SimilarMatch } from "@mindfulverse/core/similar";
import type { Ayah } from "@mindfulverse/core/types";
import { useEffect, useState } from "react";
import { Text as RNText, View } from "react-native";

import { space, useTheme } from "../../theme";
import { ArabicText, Text } from "../../ui";
import { ActionLink } from "./ActionLink";
import { SectionHeading } from "./RelatedVerses";

type Verses =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; ayahs: Ayah[] };

/** One match: its Arabic with the shared words marked, the translation,
 *  and a link to open it. */
function MatchRow({
  ayah,
  match,
  names,
  onOpenVerse,
}: {
  ayah: Ayah;
  match: SimilarMatch;
  names: Map<number, string> | null;
  onOpenVerse: (a: Ayah) => void;
}) {
  const { colors } = useTheme();
  const reference = verseReference(ayah.verseKey, names);
  return (
    <View
      style={{
        borderLeftColor: colors.indigoWash,
        borderLeftWidth: 2,
        gap: 6,
        paddingLeft: space.md,
        paddingVertical: space.sm,
      }}
    >
      <ArabicText scale={0.74}>
        {markShared(ayah.arabic, match.shared).map((part, i) =>
          part.shared ? (
            <RNText
              // runs never reorder, so the index is a stable key
              // oxlint-disable-next-line react/no-array-index-key
              key={i}
              style={{
                backgroundColor: colors.indigoWash,
                color: colors.indigo,
              }}
            >
              {part.text}
            </RNText>
          ) : (
            part.text
          )
        )}
      </ArabicText>
      <Text variant="translation">{ayah.translation}</Text>
      <ActionLink
        accessibilityRole="link"
        accessibilityLabel={`Open ${reference}`}
        onPress={() => onOpenVerse(ayah)}
        style={{
          alignSelf: "flex-start",
          justifyContent: "center",
          minHeight: 44,
        }}
        title={reference}
      />
    </View>
  );
}

/** Web's SimilarWording: other verses worded almost the same as this one.
 *  Renders nothing when there are none or the data can't be read. */
export function SimilarWording({
  ayah,
  onOpenVerse,
}: {
  ayah: Ayah;
  onOpenVerse: (a: Ayah) => void;
}) {
  const { colors } = useTheme();
  const [matches, setMatches] = useState<SimilarMatch[]>([]);
  const [names, setNames] = useState<Map<number, string> | null>(null);
  const [all, setAll] = useState(false);
  const [verses, setVerses] = useState<Verses>({ kind: "loading" });

  useEffect(() => {
    let live = true;
    setMatches([]);
    setAll(false);
    setVerses({ kind: "loading" });
    const load = async () => {
      try {
        const data = await loadSimilarVerses();
        if (live) {
          setMatches(similarTo(data, ayah.verseKey));
        }
        const surahs = await loadSurahs();
        if (live) {
          setNames(new Map(surahs.map((s) => [s.number, s.name])));
        }
      } catch {
        /* the commentary below still stands on its own */
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [ayah.verseKey]);

  // Read only the verses on show; "Show all" reads the rest.
  const shown = all ? matches : matches.slice(0, SIMILAR_SHOWN);
  const shownKeys = shown.map((m) => m.verseKey).join(",");
  useEffect(() => {
    if (shownKeys === "") {
      return;
    }
    let live = true;
    const load = async () => {
      try {
        const ayahs = await loadAyahsByKeys(shownKeys.split(","));
        if (live) {
          setVerses({ ayahs, kind: "ready" });
        }
      } catch {
        if (live) {
          setVerses({ kind: "failed" });
        }
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [shownKeys]);

  if (matches.length === 0) {
    return null;
  }
  const byKey = new Map(
    verses.kind === "ready" ? verses.ayahs.map((a) => [a.verseKey, a]) : []
  );
  // After "Show all", the first rows stay while the rest load.
  const more =
    verses.kind === "ready" && shown.some((m) => !byKey.has(m.verseKey));
  return (
    <View
      style={{
        borderBottomColor: colors.line,
        borderBottomWidth: 1,
        gap: space.sm,
        paddingBottom: space.md,
      }}
    >
      <SectionHeading>{SIMILAR_HEADING}</SectionHeading>
      {verses.kind === "loading" ? <Text variant="muted">Opening…</Text> : null}
      {verses.kind === "failed" ? (
        <Text variant="muted">Couldn’t open these verses. Try again.</Text>
      ) : null}
      {shown.map((m) => {
        const a = byKey.get(m.verseKey);
        return a ? (
          <MatchRow
            key={m.verseKey}
            ayah={a}
            match={m}
            names={names}
            onOpenVerse={onOpenVerse}
          />
        ) : null;
      })}
      {more ? <Text variant="muted">Opening…</Text> : null}
      {!all && matches.length > SIMILAR_SHOWN ? (
        <ActionLink
          title={similarShowAll(matches.length)}
          onPress={() => setAll(true)}
          style={{
            alignSelf: "flex-start",
            justifyContent: "center",
            minHeight: 44,
          }}
        />
      ) : null}
      <Text variant="muted" style={{ fontSize: 13, lineHeight: 19 }}>
        {SIMILAR_CREDIT}
      </Text>
    </View>
  );
}
