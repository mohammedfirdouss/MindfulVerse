import {
  READ_ON_QURANREFLECT,
  REFLECTIONS_CREDIT,
  REFLECTIONS_ELSEWHERE,
  REFLECTIONS_EMPTY,
  REFLECTIONS_FAILED,
  REFLECTIONS_HEADING,
  REFLECTIONS_LOADING,
  REFLECTIONS_MORE,
  REFLECTIONS_OPEN,
  REFLECTIONS_RETRY,
  clampReflection,
  loadReflections,
  verseReflectionsUrl,
} from "@mindfulverse/core/reflections";
import type {
  Reflection,
  ReflectionsView,
} from "@mindfulverse/core/reflections";
import type { Ayah } from "@mindfulverse/core/types";
import { useState } from "react";
import { Linking, View } from "react-native";

import { NEON_BRANCH_ID, NEON_FUNCTION_HOST_SUFFIX } from "../../env";
import { fetchWithTimeout } from "../../fetchWithTimeout";
import { fonts, space, useTheme } from "../../theme";
import { Text } from "../../ui";
import { ActionLink } from "./ActionLink";
import { SectionHeading } from "./RelatedVerses";

/** Where the reflections function answers, or null in a build without
 *  Neon, which then shows no reflections. */
const REFLECTIONS_URL =
  NEON_BRANCH_ID && NEON_FUNCTION_HOST_SUFFIX
    ? `https://${NEON_BRANCH_ID}-reflections${NEON_FUNCTION_HOST_SUFFIX}`
    : null;

const actionStyle = {
  alignSelf: "flex-start",
  justifyContent: "center",
  minHeight: 44,
} as const;

function ReflectionItem({ reflection }: { reflection: Reflection }) {
  const { colors } = useTheme();
  const paragraphs = clampReflection(reflection.body);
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
      <Text style={{ fontFamily: fonts.readSemiBold, fontSize: 15 }}>
        {reflection.author}
      </Text>
      {paragraphs.map((p, i) => (
        <Text key={i} variant="soft">
          {p}
        </Text>
      ))}
      <ActionLink
        accessibilityRole="link"
        title={READ_ON_QURANREFLECT}
        onPress={() => void Linking.openURL(reflection.url).catch(() => {})}
        style={actionStyle}
      />
    </View>
  );
}

function ReflectionsSection({ ayah, base }: { ayah: Ayah; base: string }) {
  const { colors } = useTheme();
  const [view, setView] = useState<ReflectionsView>({ status: "closed" });

  async function open() {
    setView({ status: "loading" });
    try {
      const reflections = await loadReflections(
        base,
        ayah.surah,
        ayah.ayah,
        fetchWithTimeout
      );
      setView({ reflections, status: "ready" });
    } catch {
      setView({ status: "failed" });
    }
  }

  return (
    <View
      style={{
        borderBottomColor: colors.line,
        borderBottomWidth: 1,
        gap: space.sm,
        paddingBottom: space.md,
      }}
    >
      <SectionHeading>{REFLECTIONS_HEADING}</SectionHeading>
      {view.status === "closed" ? (
        <ActionLink
          title={REFLECTIONS_OPEN}
          onPress={() => void open()}
          style={actionStyle}
        />
      ) : null}
      {view.status === "loading" ? (
        <Text variant="muted">{REFLECTIONS_LOADING}</Text>
      ) : null}
      {view.status === "failed" ? (
        <>
          <Text variant="muted">{REFLECTIONS_FAILED}</Text>
          <ActionLink
            title={REFLECTIONS_RETRY}
            onPress={() => void open()}
            style={actionStyle}
          />
        </>
      ) : null}
      {view.status === "ready" ? (
        <>
          {view.reflections.length === 0 ? (
            <Text variant="muted">{REFLECTIONS_EMPTY}</Text>
          ) : (
            view.reflections.map((r) => (
              <ReflectionItem key={r.id} reflection={r} />
            ))
          )}
          <ActionLink
            accessibilityRole="link"
            title={
              view.reflections.length === 0
                ? REFLECTIONS_ELSEWHERE
                : REFLECTIONS_MORE
            }
            onPress={() =>
              void Linking.openURL(
                verseReflectionsUrl(ayah.surah, ayah.ayah)
              ).catch(() => {})
            }
            style={actionStyle}
          />
          {view.reflections.length > 0 ? (
            <Text variant="muted" style={{ fontSize: 13, lineHeight: 19 }}>
              {REFLECTIONS_CREDIT}
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** Web's OthersReflections: what others reflected on the verse, from
 *  QuranReflect, loaded only when asked for. Renders nothing in a build
 *  without the reflections function. */
export function OthersReflections({ ayah }: { ayah: Ayah }) {
  if (!REFLECTIONS_URL) {
    return null;
  }
  return (
    <ReflectionsSection
      key={ayah.verseKey}
      ayah={ayah}
      base={REFLECTIONS_URL}
    />
  );
}
