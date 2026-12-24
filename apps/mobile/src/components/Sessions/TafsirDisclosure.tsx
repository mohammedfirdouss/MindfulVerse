import { commentaryParagraphs } from "@mindfulverse/core/commentaryText";
// Web's SessionPlayer TafsirDisclosure: Ibn Kathir for the step's verses, read
// on first open. Long entries show their opening paragraphs verbatim with the
// rest one tap away, so a session stays guided rather than like homework.
import {
  loadSurahAyahs,
  loadSurahSaadi,
  loadSurahTafsir,
  parseVerseKey,
} from "@mindfulverse/core/data";
import type { TafsirChoice } from "@mindfulverse/core/tafsirChoice";
import { SAADI_CREDIT, TAFSIR_CREDIT } from "@mindfulverse/core/tafsirCredit";
import { tafsirGroup, tafsirHeading } from "@mindfulverse/core/tafsirGroup";
import type { Ayah, SaadiEntry } from "@mindfulverse/core/types";
import { useRef, useState } from "react";
import { View } from "react-native";

import { space, useTheme } from "../../theme";
import { Star, Text, UnderlineTabs } from "../../ui";
import { ActionLink } from "../Reader/ActionLink";
import { SaadiText } from "../Reader/SaadiText";
import {
  TAFSIR_CHOICES,
  tafsirName,
  useTafsirChoice,
} from "../Reader/tafsirChoice";
import { TafsirGroup } from "../Reader/TafsirGroup";
import { excerptCount } from "./logic";

type TafsirEntry = {
  verseKey: string;
  /** The verses the commentary explains together, this one included. */
  group: Ayah[];
} & ({ text: string } | { saadi: SaadiEntry });

/** The step's commentary in the chosen tafsir, each passage once: two
 *  verses of one passage share an entry. */
async function loadEntries(
  verseKeys: string[],
  choice: TafsirChoice
): Promise<TafsirEntry[]> {
  const surahs = [...new Set(verseKeys.map((vk) => parseVerseKey(vk).surah))];
  const loader = choice === "saadi" ? loadSurahSaadi : loadSurahTafsir;
  const maps: Record<string, string | SaadiEntry>[] = await Promise.all(
    surahs.map((s) => loader(s))
  );
  const bySurah = new Map(surahs.map((s, i) => [s, maps[i]]));
  const whole = await Promise.all(surahs.map((s) => loadSurahAyahs(s)));
  const ayahsOf = new Map(surahs.map((s, i) => [s, whole[i]]));
  const entries: TafsirEntry[] = [];
  const shown = new Set<string>();
  for (const vk of verseKeys) {
    const { surah, ayah } = parseVerseKey(vk);
    const map = bySurah.get(surah) ?? {};
    const indexed = Object.keys(map)
      .map(Number)
      .sort((a, b) => a - b);
    const group = tafsirGroup(indexed, ayahsOf.get(surah) ?? [], ayah);
    const id = group[0]?.verseKey;
    const value = id ? map[String(group[0].ayah)] : undefined;
    if (!id || !value || shown.has(id)) {
      continue;
    }
    shown.add(id);
    entries.push(
      typeof value === "string"
        ? { group, text: value, verseKey: vk }
        : { group, saadi: value, verseKey: vk }
    );
  }
  return entries;
}

type TafsirStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; entries: TafsirEntry[] };

function TafsirExcerpt({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const paragraphs = commentaryParagraphs(text);
  const count = excerptCount(paragraphs);
  const truncated = count < paragraphs.length;
  const shown = expanded ? paragraphs : paragraphs.slice(0, count);
  return (
    <View style={{ alignItems: "flex-start", gap: space.sm + 4 }}>
      {shown.map((p, i) => (
        <Text key={i} selectable>
          {p}
        </Text>
      ))}
      {truncated && !expanded ? (
        <ActionLink
          title="Read the full commentary"
          onPress={() => setExpanded(true)}
          style={{ justifyContent: "center", minHeight: 44 }}
        />
      ) : null}
    </View>
  );
}

export function TafsirDisclosure({
  verseKeys,
  surahNames,
}: {
  verseKeys: string[];
  surahNames: Map<number, string>;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<TafsirStatus>({ kind: "idle" });
  const [choice, setChoice] = useTafsirChoice();
  // Only the latest request may show: switching tafsir mid-load drops the
  // earlier one.
  const latest = useRef(0);

  async function load(which: TafsirChoice) {
    latest.current += 1;
    const mine = latest.current;
    setStatus({ kind: "loading" });
    let next: TafsirStatus;
    try {
      next = { entries: await loadEntries(verseKeys, which), kind: "ready" };
    } catch {
      next = { kind: "error" };
    }
    if (mine === latest.current) {
      setStatus(next);
    }
  }

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next && (status.kind === "idle" || status.kind === "error")) {
      void load(choice);
    }
  }

  function choose(next: TafsirChoice) {
    setChoice(next);
    void load(next);
  }

  return (
    <View style={{ alignItems: "flex-start", gap: space.md }}>
      <ActionLink
        title={open ? "Hide the commentary" : "Read the commentary"}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        style={{ justifyContent: "center", minHeight: 44 }}
      />
      {open ? (
        <View
          style={{
            alignSelf: "stretch",
            borderBottomWidth: 1,
            borderColor: colors.line,
            borderTopWidth: 1,
            gap: space.lg,
            paddingVertical: space.md,
          }}
        >
          <UnderlineTabs
            label="Tafsir"
            options={TAFSIR_CHOICES}
            value={choice}
            onChange={choose}
          />
          {status.kind === "loading" || status.kind === "idle" ? (
            <Text variant="muted" accessibilityLiveRegion="polite">
              Fetching the commentary…
            </Text>
          ) : null}
          {status.kind === "error" ? (
            <View style={{ alignItems: "flex-start", gap: space.xs }}>
              <Text variant="muted">
                The commentary isn’t available offline yet. Try again when
                you’re connected.
              </Text>
              <ActionLink
                title="Try again"
                onPress={() => void load(choice)}
                style={{ justifyContent: "center", minHeight: 44 }}
              />
            </View>
          ) : null}
          {status.kind === "ready" && status.entries.length === 0 ? (
            <Text variant="muted">
              There’s no commentary for these verses yet.
            </Text>
          ) : null}
          {status.kind === "ready"
            ? status.entries.map((e) => {
                const name = surahNames.get(parseVerseKey(e.verseKey).surah);
                return (
                  <View key={e.verseKey} style={{ gap: space.sm }}>
                    <View
                      style={{
                        alignItems: "center",
                        flexDirection: "row",
                        gap: space.sm,
                      }}
                    >
                      <View
                        importantForAccessibility="no-hide-descendants"
                        accessibilityElementsHidden
                      >
                        <Star
                          label={parseVerseKey(e.verseKey).ayah}
                          size={36}
                          tone="plain"
                        />
                      </View>
                      <Text variant="eyebrow" style={{ flex: 1 }}>
                        {name ? `${name}, ` : ""}
                        {tafsirHeading(e.group, tafsirName(choice))}
                      </Text>
                    </View>
                    {e.group.every((a) =>
                      verseKeys.includes(a.verseKey)
                    ) ? null : (
                      <TafsirGroup group={e.group} />
                    )}
                    {"saadi" in e ? (
                      <SaadiText entry={e.saadi} excerpt />
                    ) : (
                      <TafsirExcerpt text={e.text} />
                    )}
                  </View>
                );
              })
            : null}
          {status.kind === "ready" && status.entries.length > 0 ? (
            <Text variant="muted" style={{ fontSize: 14, lineHeight: 21 }}>
              {choice === "saadi" ? SAADI_CREDIT : TAFSIR_CREDIT}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
