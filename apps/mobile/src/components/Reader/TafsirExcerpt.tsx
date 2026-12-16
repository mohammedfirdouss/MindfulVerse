import {
  commentaryParagraphs,
  excerptCount,
} from "@mindfulverse/core/commentaryText";
import { useState } from "react";
import { View } from "react-native";

import { space } from "../../theme";
import { Text } from "../../ui";
import { ActionLink } from "./ActionLink";

/** Web's TafsirExcerpt: the opening of a long commentary entry, verbatim,
 *  with the rest one tap away. */
export function TafsirExcerpt({
  text,
  limit,
  scale,
  moreLabel,
}: {
  text: string;
  /** About how many characters to open with. */
  limit?: number;
  scale?: number;
  /** Names the button's verses for screen readers. */
  moreLabel?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const paragraphs = commentaryParagraphs(text);
  const count = excerptCount(paragraphs, limit);
  const shown = expanded ? paragraphs : paragraphs.slice(0, count);
  return (
    <View style={{ alignItems: "flex-start", gap: space.sm + 4 }}>
      {shown.map((p, i) => (
        <Text key={i} selectable scale={scale}>
          {p}
        </Text>
      ))}
      {count < paragraphs.length && !expanded ? (
        <ActionLink
          title="Read the full commentary"
          accessibilityLabel={moreLabel}
          onPress={() => setExpanded(true)}
          style={{ justifyContent: "center", minHeight: 44 }}
        />
      ) : null}
    </View>
  );
}
