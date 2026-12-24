// The top of Home (web: apps/web/src/pages/Home.tsx): the surah journal comes
// first. Continue the surah in progress, begin the surah your circle is
// reading (at this week's verses when it has them), or begin with a short one.
import {
  juzCountLine,
  KHATM_PLAN_LINE,
  KHATM_WAITS_LINE,
  khatmDayLine,
  khatmToday,
  lastNightLine,
  readJuzLabel,
  todayJuz,
} from "@mindfulverse/core/circleKhatm";
import type { KhatmCircle } from "@mindfulverse/core/circles";
import type { SurahMark } from "@mindfulverse/core/progress";
import type { SurahMeta } from "@mindfulverse/core/types";
import { router } from "expo-router";
import type { Href } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";

import { fonts, space, useTheme } from "../../theme";
import {
  Button,
  CartoucheButton,
  LinkPressable,
  Star,
  surahTone,
  Text,
} from "../../ui";
import { FadeRise } from "../../ui/FadeRise";
import { fittingVerse } from "../Circles/circleModel";
import { useJuzCounts } from "../Circles/useCircleCount";
import { usePartHref } from "../Khatm/useKhatm";
import { surahPageLabel } from "../Tadabbur/intention";
import { actionRow } from "../Tadabbur/layout";
import { HomeSection, WORD_INSET } from "./HomeSection";
import {
  BEGIN_LINE,
  BEGIN_TITLE,
  CIRCLE_EYEBROW,
  CONTINUE_EYEBROW,
  continueTitle,
  namedAction,
  namedEyebrow,
  namedLine,
  RESUME_ACTION,
  starterLabel,
  surahName,
  verseCount,
  whereYouAre,
  withMark,
  yourCircleLink,
} from "./leadModel";
import type { Lead } from "./leadModel";

const STAR = 42;
const title = { fontSize: 22, lineHeight: 28 } as const;
const small = { fontSize: 15, lineHeight: 21 } as const;

const surahHref = (surah: number, ayah?: number): Href => ({
  params:
    ayah === undefined
      ? { surah: String(surah) }
      : { surah: String(surah), v: String(ayah) },
  pathname: "/tadabbur/[surah]",
});

interface LeadProps {
  lead: Lead;
  surahs: Map<number, SurahMeta>;
  /** What each surah's star shows. */
  marks: Map<number, SurahMark>;
  surahNames: Map<number, string>;
  /** How many circles this device is in, for "Your circle(s)". */
  joinedCount: number;
  /** Puts the surah in progress aside. */
  onNotNow: (surah: number) => void;
}

export function SurahLead({
  reduce,
  ...rest
}: LeadProps & { reduce: boolean }) {
  const body = <LeadBody {...rest} />;
  return (
    <FadeRise reduce={reduce}>
      {rest.lead.kind === "starters" ? (
        <View style={{ marginTop: space.md }}>{body}</View>
      ) : (
        <HomeSection>{body}</HomeSection>
      )}
    </FadeRise>
  );
}

function LeadBody({
  lead,
  surahs,
  marks,
  surahNames,
  joinedCount,
  onNotNow,
}: LeadProps) {
  if (lead.kind === "continue") {
    return (
      <>
        <LeadSurah
          eyebrow={CONTINUE_EYEBROW}
          surah={lead.surah}
          name={surahName(lead.surah, surahs)}
          mark={marks.get(lead.surah)}
          line={whereYouAre(lead.ayah, surahs.get(lead.surah))}
        />
        <View style={actionRow}>
          <CartoucheButton
            title={RESUME_ACTION}
            accessibilityLabel={continueTitle(lead.surah, surahNames)}
            onPress={() => router.push(surahHref(lead.surah, lead.ayah))}
          />
          <CartoucheButton
            second
            title="Not now"
            accessibilityHint="Takes this surah off Home until you ponder it again"
            onPress={() => onNotNow(lead.surah)}
          />
        </View>
        <Words>
          <WordLink
            title={surahPageLabel(surahName(lead.surah, surahs))}
            href={{
              params: { surah: String(lead.surah) },
              pathname: "/tadabbur/journal/[surah]",
            }}
          />
        </Words>
      </>
    );
  }
  if (lead.kind === "named") {
    const name = surahName(lead.surah, surahs);
    const verse = fittingVerse(lead.verse, surahs.get(lead.surah)?.ayahCount);
    return (
      <>
        <LeadSurah
          eyebrow={namedEyebrow(lead.name)}
          surah={lead.surah}
          name={name}
          mark={marks.get(lead.surah)}
          line={namedLine(verse, lead.verseEnd)}
        />
        <CartoucheButton
          title={namedAction(name, verse)}
          onPress={() => router.push(surahHref(lead.surah, verse ?? undefined))}
        />
        <Words>
          <WordLink title="Choose another surah" href="/tadabbur" />
          <WordLink title={yourCircleLink(joinedCount)} href="/circles" />
        </Words>
      </>
    );
  }
  if (lead.kind === "khatm") {
    return <KhatmLead circle={lead.circle} joinedCount={joinedCount} />;
  }
  if (lead.kind === "circle") {
    const name = surahName(lead.surah, surahs);
    return (
      <>
        <LeadSurah
          eyebrow={CIRCLE_EYEBROW}
          surah={lead.surah}
          name={name}
          mark={marks.get(lead.surah)}
          line={BEGIN_LINE}
        />
        <CartoucheButton
          title={`Begin ${name}`}
          onPress={() => router.push(surahHref(lead.surah))}
        />
        <Words>
          <WordLink title="Choose another surah" href="/tadabbur" />
        </Words>
      </>
    );
  }
  return (
    <>
      <Text variant="h2" style={title}>
        {BEGIN_TITLE}
      </Text>
      <Text variant="soft" style={small}>
        {BEGIN_LINE}
      </Text>
      <View accessibilityLabel="Short surahs" style={{ marginTop: space.sm }}>
        {lead.surahs.map((n) => (
          <StarterRow
            key={n}
            surah={n}
            name={starterLabel(n, surahs)}
            verses={verseCount(n, surahs)}
            mark={marks.get(n)}
          />
        ))}
      </View>
      <Words>
        <WordLink title="Choose another surah" href="/tadabbur" />
      </Words>
    </>
  );
}

/** A khatm circle's day: today's juz, opened in the reader, or when it
 *  starts. */
function KhatmLead({
  circle,
  joinedCount,
}: {
  circle: KhatmCircle;
  joinedCount: number;
}) {
  const today = khatmToday();
  const juz = todayJuz(circle.startDay, today);
  const [counts] = useJuzCounts(circle.code);
  const juzHref = usePartHref(null);
  const mine = juz !== null && counts?.mine[juz - 1] === true;
  const dayLine = khatmDayLine(circle.startDay, today) ?? "";
  const line =
    lastNightLine(circle.startDay, today) ??
    (juz === null
      ? KHATM_PLAN_LINE
      : (juzCountLine(counts, juz) ?? KHATM_WAITS_LINE));
  return (
    <>
      <View style={{ gap: space.sm, marginBottom: 14 }}>
        <Text variant="muted" style={small}>
          {`${circle.name} is reading the Qur’an`}
        </Text>
        <View style={{ alignItems: "center", flexDirection: "row", gap: 14 }}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Star
              label={juz ?? ""}
              size={STAR}
              tone={mine ? "done" : "today"}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="h2" style={title}>
              {dayLine}
            </Text>
            <Text variant="soft" style={small}>
              {line}
            </Text>
          </View>
        </View>
      </View>
      {juz === null ? (
        <CartoucheButton
          title={yourCircleLink(joinedCount)}
          onPress={() => router.push("/circles")}
        />
      ) : (
        <>
          <CartoucheButton
            title={readJuzLabel(juz)}
            onPress={() => router.push(juzHref(juz))}
          />
          <Words>
            <WordLink title={yourCircleLink(joinedCount)} href="/circles" />
          </Words>
        </>
      )}
    </>
  );
}

/** Whose surah it is, its star and name, and where to pick it up. */
function LeadSurah({
  eyebrow,
  surah,
  name,
  mark,
  line,
}: {
  eyebrow: string;
  surah: number;
  name: string;
  mark: SurahMark | undefined;
  line: string;
}) {
  return (
    <View style={{ gap: space.sm, marginBottom: 14 }}>
      <Text variant="muted" style={small}>
        {eyebrow}
      </Text>
      <View style={{ alignItems: "center", flexDirection: "row", gap: 14 }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Star label={surah} size={STAR} tone={surahTone(mark)} />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            variant="h2"
            accessibilityLabel={withMark(name, mark)}
            style={title}
          >
            {name}
          </Text>
          <Text variant="soft" style={small}>
            {line}
          </Text>
        </View>
      </View>
    </View>
  );
}

function StarterRow({
  surah,
  name,
  verses,
  mark,
}: {
  surah: number;
  name: string;
  verses: string | null;
  mark: SurahMark | undefined;
}) {
  const { colors } = useTheme();
  return (
    <LinkPressable
      href={surahHref(surah)}
      accessibilityRole="button"
      accessibilityLabel={withMark(verses ? `${name}, ${verses}` : name, mark)}
      style={({ pressed }) => ({
        alignItems: "center",
        borderBottomColor: colors.line,
        borderBottomWidth: 1,
        flexDirection: "row",
        gap: 14,
        opacity: pressed ? 0.6 : 1,
        paddingVertical: 7,
      })}
    >
      <Star label={surah} size={STAR} tone={surahTone(mark)} />
      <View
        style={{
          alignItems: "center",
          columnGap: 12,
          flex: 1,
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ fontFamily: fonts.readMedium, lineHeight: 24 }}>
          {name}
        </Text>
        {verses ? (
          <Text variant="muted" style={small}>
            {verses}
          </Text>
        ) : null}
      </View>
    </LinkPressable>
  );
}

/** Quieter actions, side by side until they need a line each. */
function Words({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        columnGap: 14,
        flexDirection: "row",
        flexWrap: "wrap",
        marginHorizontal: WORD_INSET,
        marginTop: space.xs,
      }}
    >
      {children}
    </View>
  );
}

function WordLink({ title: words, href }: { title: string; href: Href }) {
  return (
    <Button
      kind="ghost"
      accessibilityRole="link"
      title={words}
      onPress={() => router.push(href)}
    />
  );
}
