import {
  currentPassage,
  DISCUSSION_QUESTIONS,
  nextPassage,
  portionVerseKeys,
  surahFinished,
} from "@mindfulverse/core/circlePortion";
import type { Passage } from "@mindfulverse/core/circlePortion";
import {
  deleteCircle,
  fetchCircleHistory,
  isKhatmCircle,
  joinCircle,
  leaveCircle,
  updateCircle,
} from "@mindfulverse/core/circles";
import type { Circle, CircleHistoryEntry } from "@mindfulverse/core/circles";
// One circle, shown once whether this device joined it, the person started
// it, or both (web: CircleCard in pages/Circles.tsx): what it's reading, who's
// in it, questions for when they meet, how to share it, and what can change.
import { passageLine } from "@mindfulverse/core/surahReflection";
import type { SurahMeta } from "@mindfulverse/core/types";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ActivityIndicator, Alert, Pressable, Share, View } from "react-native";
import type { ViewStyle } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import { Button, CartoucheButton, Star, Text } from "../../ui";
import { ChevronIcon } from "../../ui/icons";
import { FormError } from "../Account/parts";
import { circleCountText } from "../Home/weekModel";
import { TafsirDisclosure } from "../Sessions/TafsirDisclosure";
import { CircleForm } from "./CircleForm";
import {
  circleSummary,
  deleteLine,
  FINISHED_SURAH,
  FULL_NOTE,
  inviteMessage,
  inviteUrl,
  passagePlace,
  qrCaption,
  qrLabel,
  readTogetherLine,
} from "./circleModel";
import type { CircleEntry } from "./circleModel";
import { CircleQr } from "./CircleQr";
import { CircleRead } from "./CircleRead";
import { KhatmCircleBody } from "./KhatmCircleBody";
import { PassageStars } from "./PassageStars";
import { useCircleCounts, useCircleReads } from "./useCircleCount";

type Mode = "view" | "edit" | "confirm-delete";

const SMALL = { fontSize: 15.5, lineHeight: 22 } as const;
const SHARE_FAILED = "Couldn’t open the share sheet.";

async function shareCircle(
  circle: Circle,
  surahs: Map<number, SurahMeta>
): Promise<boolean> {
  try {
    await Share.share({ message: inviteMessage(circle, surahs) });
    return true;
  } catch {
    return false;
  }
}

/** A text action; `danger` is red. */
function QuietAction({
  title,
  danger = false,
  busy = false,
  style,
  onPress,
}: {
  title: string;
  danger?: boolean;
  busy?: boolean;
  style?: ViewStyle;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const color = danger ? colors.kola : colors.indigo;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: "center",
          flexDirection: "row",
          gap: space.sm,
          minHeight: 44,
          minWidth: 44,
          opacity: pressed ? 0.6 : 1,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={color} /> : null}
      <Text
        style={{
          color,
          fontFamily: fonts.readMedium,
          fontSize: 16,
          lineHeight: 24,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** A full-width row under a thin line. With `expanded` it opens what is below
 *  it; without, its chevron points onwards. */
function ActionRow({
  title,
  strong = false,
  expanded,
  onPress,
}: {
  title: string;
  /** A heading's colour and weight, not an action's. */
  strong?: boolean;
  expanded?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const turn = expanded ? "-90deg" : "90deg";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: "center",
        borderTopColor: colors.line,
        borderTopWidth: 1,
        flexDirection: "row",
        gap: space.md,
        justifyContent: "space-between",
        minHeight: 54,
        opacity: pressed ? 0.6 : 1,
        paddingVertical: space.sm,
      })}
    >
      <Text
        style={{
          color: strong ? colors.indigoDeep : colors.indigo,
          flexShrink: 1,
          fontFamily: strong ? fonts.readSemiBold : fonts.readMedium,
          fontSize: 16,
          lineHeight: 24,
        }}
      >
        {title}
      </Text>
      <View
        style={{
          transform: [{ rotate: expanded === undefined ? "0deg" : turn }],
        }}
      >
        <ChevronIcon color={colors.inkFaint} />
      </View>
    </Pressable>
  );
}

/** One circle's part of the page, below a thin line when it isn't the first. */
function Section({ first, children }: { first: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        borderTopColor: colors.lineStrong,
        borderTopWidth: first ? 0 : 1,
        gap: space.md,
        paddingTop: first ? space.sm : space.xl,
      }}
    >
      {children}
    </View>
  );
}

export function CircleCard({
  entry,
  surahs,
  surahList,
  passages,
  showOnHomeLabel,
  initialQr,
  first,
  main,
  onEditing,
  onSaved,
  onDeleted,
}: {
  entry: CircleEntry;
  surahs: Map<number, SurahMeta>;
  surahList: SurahMeta[];
  passages: Map<number, Passage[]>;
  showOnHomeLabel: boolean;
  initialQr: boolean;
  first: boolean;
  /** Draws this circle's button as the page's main one. */
  main: boolean;
  onEditing: (editing: boolean) => void;
  onSaved: (circle: Circle) => void;
  onDeleted: (code: string) => void;
}) {
  const { circle, owned, joined, onHome } = entry;
  const { colors } = useTheme();
  const [mode, setMode] = useState<Mode>("view");
  const [busy, setBusy] = useState(false);
  const [moving, setMoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(initialQr);
  const [discuss, setDiscuss] = useState(false);
  const [history, setHistory] = useState<{
    code: string;
    entries: CircleHistoryEntry[];
  }>();
  // A khatm circle reads no surah: only a surah circle has the rest.
  const sc = isKhatmCircle(circle) ? null : circle;
  const surahPassages = sc ? (passages.get(sc.surah) ?? []) : [];
  const ayahCount = sc ? surahs.get(sc.surah)?.ayahCount : undefined;
  const passage = sc ? currentPassage(surahPassages, sc) : null;
  const place = sc ? passagePlace(surahPassages, sc, ayahCount) : null;
  const next = sc && owned ? nextPassage(surahPassages, sc, ayahCount) : null;
  const counts = useCircleCounts(circle.code);
  const countLine = circleCountText(circle, counts.members, counts.reflected);
  const [reads, setReads] = useCircleReads(sc ? circle.code : null);
  const verseKeys = sc ? portionVerseKeys(sc) : [];
  const surahNames = useMemo(
    () => new Map([...surahs].map(([n, s]) => [n, s.name])),
    [surahs]
  );
  const together =
    sc && history?.code === circle.code
      ? readTogetherLine(history.entries, sc.surah, surahs)
      : null;

  useEffect(() => {
    let alive = true;
    void fetchCircleHistory(circle.code).then((entries) => {
      if (alive) {
        setHistory({ code: circle.code, entries });
      }
    });
    return () => {
      alive = false;
    };
  }, [circle.code, circle.surah]);

  async function moveOn(p: Passage) {
    setMoving(true);
    setError(null);
    const result = await updateCircle(circle.code, {
      verse: p.from,
      verseEnd: p.to === p.from ? null : p.to,
    });
    setMoving(false);
    if (result.ok) {
      onSaved(result.value);
      return;
    }
    setError(result.error.message);
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const result = await deleteCircle(circle.code);
    setBusy(false);
    if (result.ok) {
      onDeleted(circle.code);
      return;
    }
    setError(result.error.message);
  }

  async function share() {
    const ok = await shareCircle(circle, surahs);
    setError(ok ? null : SHARE_FAILED);
  }

  function changeMode(to: Mode) {
    setMode(to);
    onEditing(to === "edit");
  }

  if (mode === "edit") {
    return (
      <Section first={first}>
        <Text variant="h2">{`Edit ${circle.name}`}</Text>
        <CircleForm
          surahs={surahList}
          passages={passages}
          initial={circle}
          main={main}
          submitTitle="Save changes"
          onCancel={() => changeMode("view")}
          onSubmit={async (draft) => {
            const result = await updateCircle(circle.code, draft);
            if (result.ok) {
              onSaved(result.value);
              changeMode("view");
            }
            return result;
          }}
        />
      </Section>
    );
  }

  const NextButton = main ? CartoucheButton : Button;
  return (
    <Section first={first}>
      <View style={{ gap: 2 }}>
        {onHome && showOnHomeLabel ? (
          <Text variant="eyebrow">On Home</Text>
        ) : null}
        <Text
          variant="h1"
          maxFontSizeMultiplier={1.6}
          style={{ marginBottom: 2 }}
        >
          {circle.name}
        </Text>
        {sc ? (
          <Text
            style={{ ...SMALL, fontFamily: fonts.readMedium, fontSize: 16.5 }}
          >
            {circleSummary(sc, surahs)}
          </Text>
        ) : null}
        {passage ? (
          <Text
            variant="soft"
            style={{
              fontFamily: fonts.textItalic,
              fontSize: 16,
              lineHeight: 24,
            }}
          >
            {passage.theme}
          </Text>
        ) : null}
      </View>

      {sc ? (
        <>
          {place ? <PassageStars place={place} /> : null}
          {place || countLine || together ? (
            <View style={{ gap: 2 }}>
              {place ? (
                <Text
                  style={{
                    color: colors.indigoDeep,
                    fontFamily: fonts.readSemiBold,
                    fontSize: 16.5,
                    lineHeight: 24,
                  }}
                >
                  {`Passage ${place.number} of ${place.total}`}
                </Text>
              ) : null}
              {countLine ? (
                <Text variant="soft" style={SMALL}>
                  {countLine}
                </Text>
              ) : null}
              {together ? (
                <Text variant="soft" style={SMALL}>
                  {together}
                </Text>
              ) : null}
            </View>
          ) : null}

          <CircleRead
            circle={circle}
            joined={joined}
            members={counts.members}
            reads={reads}
            onReads={setReads}
          />
          {verseKeys.length > 0 ? (
            <TafsirDisclosure
              key={verseKeys.join(",")}
              verseKeys={verseKeys}
              surahNames={surahNames}
            />
          ) : null}

          {owned && surahFinished(sc, ayahCount) ? (
            <Text variant="soft" style={SMALL}>
              {FINISHED_SURAH}
            </Text>
          ) : null}
          {next ? (
            <View style={{ alignItems: "flex-start", gap: space.xs }}>
              <NextButton
                kind={main ? undefined : "ghost"}
                title="Next week’s verses"
                busy={moving}
                onPress={() => void moveOn(next)}
              />
              <Text variant="soft" style={SMALL}>
                {passageLine({ ...next, theme: "" })}
              </Text>
            </View>
          ) : null}
        </>
      ) : isKhatmCircle(circle) ? (
        <KhatmCircleBody
          circle={circle}
          joined={joined}
          countLine={countLine}
        />
      ) : null}

      <View style={{ borderBottomColor: colors.line, borderBottomWidth: 1 }}>
        {sc ? (
          <>
            <ActionRow
              strong
              title="Questions for when you meet"
              expanded={discuss}
              onPress={() => setDiscuss((v) => !v)}
            />
            {discuss ? (
              <View
                style={{
                  alignItems: "flex-start",
                  gap: space.sm,
                  paddingBottom: space.sm,
                }}
              >
                {DISCUSSION_QUESTIONS.map((q, i) => (
                  <View
                    key={q}
                    accessible
                    accessibilityLabel={`${i + 1}. ${q}`}
                    style={{
                      alignItems: "center",
                      flexDirection: "row",
                      gap: 12,
                    }}
                  >
                    <Star label={i + 1} size={32} tone="plain" />
                    <Text style={{ ...SMALL, flexShrink: 1 }}>{q}</Text>
                  </View>
                ))}
                <Pressable
                  accessibilityRole="link"
                  onPress={() =>
                    router.push({
                      params:
                        circle.verse === null
                          ? { surah: String(circle.surah) }
                          : {
                              surah: String(circle.surah),
                              v: String(circle.verse),
                            },
                      pathname: "/tadabbur/[surah]",
                    })
                  }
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
                    Read and reflect on your own first
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </>
        ) : null}

        <ActionRow title="Share link" onPress={() => void share()} />
        <ActionRow
          title="QR code"
          expanded={qrOpen}
          onPress={() => setQrOpen((v) => !v)}
        />
        {qrOpen ? (
          <View
            style={{
              alignItems: "flex-start",
              gap: space.sm,
              paddingBottom: space.md,
            }}
          >
            <CircleQr
              url={inviteUrl(circle.code)}
              label={qrLabel(circle.name)}
            />
            <Text variant="soft" style={SMALL}>
              {qrCaption(circle.name)}
            </Text>
          </View>
        ) : null}

        <View
          style={{
            borderTopColor: colors.line,
            borderTopWidth: 1,
            paddingVertical: space.xs,
          }}
        >
          {mode === "confirm-delete" ? (
            <Text variant="soft" style={{ ...SMALL, paddingTop: space.sm }}>
              {deleteLine(circle.name)}
            </Text>
          ) : null}
          <View
            style={{
              alignItems: "center",
              columnGap: 24,
              flexDirection: "row",
              flexWrap: "wrap",
            }}
          >
            {mode === "confirm-delete" ? (
              <>
                <QuietAction
                  title="Delete"
                  danger
                  busy={busy}
                  onPress={() => void remove()}
                />
                <Button
                  kind="ghost"
                  title="Keep it"
                  disabled={busy}
                  onPress={() => changeMode("view")}
                />
              </>
            ) : (
              <>
                {onHome ? null : (
                  <QuietAction
                    title={joined ? "Show on Home" : "Join on this phone"}
                    onPress={() =>
                      setError(joinCircle(circle) ? null : FULL_NOTE)
                    }
                  />
                )}
                {owned ? (
                  <QuietAction
                    title="Edit"
                    onPress={() => changeMode("edit")}
                  />
                ) : null}
                {joined ? (
                  <QuietAction
                    title="Leave"
                    onPress={() =>
                      Alert.alert(
                        `Leave ${circle.name}?`,
                        "You can join again with its link.",
                        [
                          { style: "cancel", text: "Stay" },
                          {
                            onPress: () => leaveCircle(circle.code),
                            style: "destructive",
                            text: "Leave",
                          },
                        ]
                      )
                    }
                  />
                ) : null}
                {owned ? (
                  <QuietAction
                    title="Delete"
                    danger
                    style={{ marginLeft: "auto" }}
                    onPress={() => changeMode("confirm-delete")}
                  />
                ) : null}
              </>
            )}
          </View>
        </View>
      </View>
      <FormError message={error} />
    </Section>
  );
}
