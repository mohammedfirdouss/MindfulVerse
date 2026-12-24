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
import { SaadiCredit, SaadiText } from "../Reader/SaadiText";
import {
  TAFSIR_CHOICES,
  tafsirName,
  useTafsirChoice,
} from "../Reader/tafsirChoice";
import { TafsirGroup, useTafsirGroup } from "../Reader/TafsirGroup";
import { useSaadiIndex, useSaadiSurah } from "../Reader/useSaadi";
import { commentaryToggleLabel } from "./logic";

const UNAVAILABLE = "The commentary isn’t available right now.";

function Opening() {
  return (
    <Text variant="muted" accessibilityLiveRegion="polite">
      Opening the commentary…
    </Text>
  );
}

function IbnKathirBody({ text }: { text: string | null }) {
  const paragraphs = commentaryParagraphs(text);
  if (text === null) {
    return <Opening />;
  }
  if (paragraphs.length === 0) {
    return <Text variant="muted">{UNAVAILABLE}</Text>;
  }
  return (
    <View style={{ gap: space.sm + 4 }}>
      {paragraphs.map((p, i) => (
        <Text key={i} selectable>
          {p}
        </Text>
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
    return (
      <View style={{ alignItems: "flex-start", gap: space.xs }}>
        <Text variant="muted">
          The commentary isn’t available offline yet. Try again when you’re
          connected.
        </Text>
        <ActionLink
          title="Try again"
          onPress={retry}
          style={{ justifyContent: "center", minHeight: 44 }}
        />
      </View>
    );
  }
  if (status.kind !== "ready") {
    return <Opening />;
  }
  const entry = status.data[String(start)];
  if (!entry) {
    return <Text variant="muted">{UNAVAILABLE}</Text>;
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
    group: ibnKathirGroup,
    ensureTafsir,
    tafsir,
    indexUnavailable,
    actions,
  }: {
    /** The verse on screen. */
    ayah: Ayah;
    /** The verses Ibn Kathir explains together, this one included. */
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
    const [choice, setChoice] = useTafsirChoice();
    const isSaadi = choice === "saadi";
    const saadiIndex = useSaadiIndex(isSaadi);
    const saadiGroup = useTafsirGroup(
      ayah,
      saadiIndex?.[String(ayah.surah)] ?? []
    );
    // Until as-Sa'di's groups are read, the verse stands alone.
    const group = isSaadi
      ? saadiIndex === undefined
        ? [ayah]
        : saadiGroup
      : ibnKathirGroup;
    const unavailable = isSaadi ? saadiIndex === null : indexUnavailable;

    if (unavailable || group.length === 0) {
      return (
        <View style={{ gap: space.sm }}>
          {actions ? (
            <View style={{ alignItems: "flex-start", flexDirection: "row" }}>
              {actions}
            </View>
          ) : null}
          <Text variant="muted">
            {unavailable ? UNAVAILABLE : "No commentary for this verse."}
          </Text>
        </View>
      );
    }

    const text = tafsir
      ? (tafsir[String(ibnKathirGroup[0]?.ayah)] ?? "")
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
              <IbnKathirBody text={text} />
            )}
          </View>
        ) : null}
      </View>
    );
  }
);
