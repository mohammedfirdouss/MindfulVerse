import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
import type { TafsirChoice } from "@mindfulverse/core/tafsirChoice";
import { TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import { tafsirHeading } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, SurahTafsir } from "@mindfulverse/core/types";
// Collapsible commentary for one verse (web's VerseCommentary): Ibn Kathir in
// English or as-Sa'di in Arabic, whichever the reader chose. The surah's
// tafsir file is read on first open; a passage's commentary is stored under
// its first ayah. Its toggle sits in the verse's action row beside `actions`
// (Share), as text links like the reader's.
import { memo, useState } from "react";
import type { ReactNode } from "react";
import { View } from "react-native";

import { space, useTheme } from "../../theme";
import { Text, UnderlineTabs } from "../../ui";
import { ActionLink } from "../Reader/ActionLink";
import {
  CommentaryOffline,
  CommentaryParagraph,
} from "../Reader/CommentaryText";
import { SaadiCredit, SaadiText } from "../Reader/SaadiText";
import {
  TAFSIR_CHOICES,
  tafsirName,
  useTafsirChoice,
} from "../Reader/tafsirChoice";
import { TafsirGroup } from "../Reader/TafsirGroup";
import { useSaadiSurah } from "../Reader/useSaadi";
import { commentaryToggleLabel } from "./logic";

const MISSING = "No commentary for this verse.";

function Opening() {
  return (
    <Text variant="muted" accessibilityLiveRegion="polite">
      Opening the commentary…
    </Text>
  );
}

function IbnKathirBody({
  text,
  failed,
  retry,
}: {
  text: string | null;
  failed: boolean;
  retry: () => void;
}) {
  const paragraphs = commentaryParagraphs(text);
  if (failed) {
    return <CommentaryOffline onRetry={retry} />;
  }
  if (text === null) {
    return <Opening />;
  }
  if (paragraphs.length === 0) {
    return <Text variant="muted">{MISSING}</Text>;
  }
  return (
    <View style={{ gap: space.sm + 4 }}>
      {paragraphs.map((p, i) => (
        <CommentaryParagraph key={i} text={p} />
      ))}
      <Text variant="muted" style={{ fontSize: 13.5, lineHeight: 20 }}>
        {TAFSIR_CREDIT}
      </Text>
    </View>
  );
}

function SaadiBody({ surah, start }: { surah: number; start: number }) {
  const { status, retry } = useSaadiSurah(surah, true);
  if (status.kind === "failed") {
    return <CommentaryOffline onRetry={retry} />;
  }
  if (status.kind !== "ready") {
    return <Opening />;
  }
  const entry = status.data[String(start)];
  if (!entry) {
    return <Text variant="muted">{MISSING}</Text>;
  }
  return (
    <View style={{ gap: space.md }}>
      <SaadiText entry={entry} />
      <SaadiCredit />
    </View>
  );
}

export const VerseCommentary = memo(
  ({
    ayah,
    groups,
    retryIndexes,
    ensureTafsir,
    tafsir,
    tafsirFailed,
    actions,
  }: {
    /** The verse on screen. */
    ayah: Ayah;
    /** The verses each tafsir explains together, this one included; null
     *  when that tafsir's index can't be read. Read with the surah, so the
     *  button's label is right from the first paint. */
    groups: { ibnKathir: Ayah[] | null; saadi: Ayah[] | null };
    retryIndexes: () => void;
    ensureTafsir: () => void;
    /** null until the tafsir file has been read. */
    tafsir: SurahTafsir | null;
    /** Ibn Kathir's file couldn't be read. */
    tafsirFailed: boolean;
    /** Other actions for the verse (Share), shown in the same row. */
    actions?: ReactNode;
  }) => {
    const { colors } = useTheme();
    const [open, setOpen] = useState(false);
    const [choice, setChoice] = useTafsirChoice();
    const isSaadi = choice === "saadi";
    const group = isSaadi ? groups.saadi : groups.ibnKathir;

    if (group === null || group.length === 0) {
      return (
        <View style={{ gap: space.sm }}>
          {actions ? (
            <View style={{ alignItems: "flex-start", flexDirection: "row" }}>
              {actions}
            </View>
          ) : null}
          {group === null ? (
            <CommentaryOffline onRetry={retryIndexes} />
          ) : (
            <Text variant="muted">{MISSING}</Text>
          )}
        </View>
      );
    }

    const text = tafsir
      ? (tafsir[String(groups.ibnKathir?.[0]?.ayah)] ?? "")
      : null;

    function toggle() {
      const next = !open;
      setOpen(next);
      if (next && !isSaadi) {
        ensureTafsir();
      }
    }

    function choose(next: TafsirChoice) {
      setChoice(next);
      if (next === "ibn-kathir") {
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
              borderBottomWidth: 1,
              borderColor: colors.line,
              borderTopWidth: 1,
              gap: space.md,
              paddingVertical: space.md,
            }}
          >
            <UnderlineTabs
              label="Tafsir"
              options={TAFSIR_CHOICES}
              value={choice}
              onChange={choose}
            />
            <Text variant="eyebrow">
              {tafsirHeading(group, tafsirName(choice))}
            </Text>
            <TafsirGroup group={group} />
            {isSaadi ? (
              <SaadiBody surah={ayah.surah} start={group[0].ayah} />
            ) : (
              <IbnKathirBody
                text={text}
                failed={tafsirFailed}
                retry={ensureTafsir}
              />
            )}
          </View>
        ) : null}
      </View>
    );
  }
);
