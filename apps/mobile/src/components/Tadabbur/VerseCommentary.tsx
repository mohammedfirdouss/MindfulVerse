import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import { tafsirHeading } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, SurahTafsir } from "@mindfulverse/core/types";
// Collapsible Ibn Kathir commentary for one verse (web's VerseCommentary):
// the surah's tafsir file is read on first open; a passage's commentary is
// stored under its first ayah. Its toggle sits in the verse's
// action row beside `actions` (Share), as kola text links like the reader's.
import { memo, useState } from "react";
import type { ReactNode } from "react";
import { View } from "react-native";

import { radius, space, useTheme } from "../../theme";
import { Text } from "../../ui";
import { ActionLink } from "../Reader/ActionLink";
import { TafsirGroup } from "../Reader/TafsirGroup";
import { commentaryToggleLabel } from "./logic";

export const VerseCommentary = memo(
  ({
    group,
    ensureTafsir,
    tafsir,
    indexUnavailable,
    actions,
  }: {
    /** The verses explained together, this one included. */
    group: Ayah[];
    ensureTafsir: () => void;
    /** null until the tafsir file has been read. */
    tafsir: SurahTafsir | null;
    indexUnavailable: boolean;
    /** Other actions for the verse (Share), shown in the same row. */
    actions?: ReactNode;
  }) => {
    const { colors } = useTheme();
    const [open, setOpen] = useState(false);

    if (indexUnavailable || group.length === 0) {
      return (
        <View style={{ gap: space.sm }}>
          {actions ? (
            <View style={{ alignItems: "flex-start", flexDirection: "row" }}>
              {actions}
            </View>
          ) : null}
          <Text variant="muted">
            {indexUnavailable
              ? "The commentary isn’t available right now."
              : "No commentary for this verse."}
          </Text>
        </View>
      );
    }

    const text = tafsir ? (tafsir[String(group[0].ayah)] ?? "") : null;
    const paragraphs = commentaryParagraphs(text);

    function toggle() {
      const next = !open;
      setOpen(next);
      if (next) {
        ensureTafsir();
      }
    }

    return (
      <View style={{ gap: space.md }}>
        <View
          style={{
            columnGap: space.lg,
            flexDirection: "row",
            flexWrap: "wrap",
            rowGap: space.sm,
          }}
        >
          <ActionLink
            title={commentaryToggleLabel(open, group)}
            accessibilityState={{ expanded: open }}
            onPress={toggle}
          />
          {actions}
        </View>
        {open ? (
          <View
            style={{
              backgroundColor: colors.cottonRaised,
              borderColor: colors.line,
              borderLeftColor: colors.indigo,
              borderLeftWidth: 3,
              borderRadius: radius.md,
              borderWidth: 1,
              gap: space.md,
              padding: space.lg,
            }}
          >
            <Text variant="eyebrow">{tafsirHeading(group)}</Text>
            <TafsirGroup group={group} />
            {text === null ? (
              <Text variant="muted" accessibilityLiveRegion="polite">
                Opening the commentary…
              </Text>
            ) : paragraphs.length === 0 ? (
              <Text variant="muted">
                The commentary isn’t available right now.
              </Text>
            ) : (
              <View style={{ gap: space.sm + 4 }}>
                {paragraphs.map((p, i) => (
                  <Text key={i} selectable>
                    {p}
                  </Text>
                ))}
              </View>
            )}
          </View>
        ) : null}
      </View>
    );
  }
);
