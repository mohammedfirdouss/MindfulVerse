// Home's lead card (web: apps/web/src/pages/Home.tsx): the surah journal comes
// first. Continue the surah in progress, begin the surah your circle is
// reading (at this week's verses when it has them), or begin with a short one.
import type { SurahMeta } from "@mindfulverse/core/types";
import { router } from "expo-router";
import type { Href } from "expo-router";
import { Pressable, View } from "react-native";

import { fonts } from "../../theme";
import { AdireCloth, Button, Text, useOnCloth } from "../../ui";
import { FadeRise } from "../../ui/FadeRise";
import { fittingVerse } from "../Circles/circleModel";
import { surahPageLabel } from "../Tadabbur/intention";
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
  whereYouAre,
  yourCircleLink,
} from "./leadModel";
import type { Lead } from "./leadModel";

const surahHref = (surah: number, ayah?: number): Href => ({
  params:
    ayah === undefined
      ? { surah: String(surah) }
      : { surah: String(surah), v: String(ayah) },
  pathname: "/tadabbur/[surah]",
});

export function SurahLead({
  lead,
  surahs,
  surahNames,
  joinedCount,
  reduce,
  onNotNow,
}: {
  lead: Lead;
  surahs: Map<number, SurahMeta>;
  surahNames: Map<number, string>;
  /** How many circles this device is in, for "Your circle(s)". */
  joinedCount: number;
  reduce: boolean;
  /** Puts the surah in progress aside. */
  onNotNow: (surah: number) => void;
}) {
  return (
    <FadeRise reduce={reduce} style={{ marginTop: 6 }}>
      <AdireCloth style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
        <View style={{ alignItems: "flex-start", gap: 10 }}>
          <LeadBody
            lead={lead}
            surahs={surahs}
            surahNames={surahNames}
            joinedCount={joinedCount}
            onNotNow={onNotNow}
          />
        </View>
      </AdireCloth>
    </FadeRise>
  );
}

function LeadBody({
  lead,
  surahs,
  surahNames,
  joinedCount,
  onNotNow,
}: {
  lead: Lead;
  surahs: Map<number, SurahMeta>;
  surahNames: Map<number, string>;
  joinedCount: number;
  onNotNow: (surah: number) => void;
}) {
  const cloth = useOnCloth();
  if (lead.kind === "continue") {
    return (
      <>
        <View
          style={{
            alignItems: "center",
            alignSelf: "stretch",
            flexDirection: "row",
            gap: 12,
          }}
        >
          <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
            <Eyebrow>{CONTINUE_EYEBROW}</Eyebrow>
            <Text
              variant="h2"
              style={{ color: cloth.strong, fontSize: 18.5, lineHeight: 24 }}
            >
              {continueTitle(lead.surah, surahNames)}
            </Text>
            <LeadLine>
              {whereYouAre(lead.ayah, surahs.get(lead.surah))}
            </LeadLine>
          </View>
          <Button
            kind="cloth"
            title={RESUME_ACTION}
            onPress={() => router.push(surahHref(lead.surah, lead.ayah))}
          />
        </View>
        <View
          style={{
            alignSelf: "stretch",
            columnGap: 18,
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
          }}
        >
          <QuietLink
            title={surahPageLabel(surahName(lead.surah, surahs))}
            href={{
              params: { surah: String(lead.surah) },
              pathname: "/tadabbur/journal/[surah]",
            }}
          />
          <QuietPress
            title="Not now"
            role="button"
            hint="Takes this surah off Home until you ponder it again"
            onPress={() => onNotNow(lead.surah)}
          />
        </View>
      </>
    );
  }
  if (lead.kind === "named") {
    const name = surahName(lead.surah, surahs);
    const verse = fittingVerse(lead.verse, surahs.get(lead.surah)?.ayahCount);
    return (
      <>
        <View style={{ gap: 4 }}>
          <Eyebrow>{namedEyebrow(lead.name)}</Eyebrow>
          <Text variant="h2" style={{ color: cloth.strong }}>
            {name}
          </Text>
        </View>
        <LeadLine>{namedLine(verse, lead.verseEnd)}</LeadLine>
        <Button
          kind="cloth"
          title={namedAction(name, verse)}
          onPress={() => router.push(surahHref(lead.surah, verse ?? undefined))}
        />
        <View>
          <QuietLink title="Choose another surah" href="/tadabbur" />
          <QuietLink title={yourCircleLink(joinedCount)} href="/circles" />
        </View>
      </>
    );
  }
  if (lead.kind === "circle") {
    const name = surahName(lead.surah, surahs);
    return (
      <>
        <View style={{ gap: 4 }}>
          <Eyebrow>{CIRCLE_EYEBROW}</Eyebrow>
          <Text variant="h2" style={{ color: cloth.strong }}>
            {name}
          </Text>
        </View>
        <LeadLine>{BEGIN_LINE}</LeadLine>
        <Button
          kind="cloth"
          title={`Begin ${name}`}
          onPress={() => router.push(surahHref(lead.surah))}
        />
        <QuietLink title="Choose another surah" href="/tadabbur" />
      </>
    );
  }
  return (
    <>
      <Text variant="h2" style={{ color: cloth.strong }}>
        {BEGIN_TITLE}
      </Text>
      <LeadLine>{BEGIN_LINE}</LeadLine>
      <View
        accessibilityLabel="Short surahs"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}
      >
        {lead.surahs.map((n) => (
          <Button
            key={n}
            kind="clothQuiet"
            title={starterLabel(n, surahs)}
            onPress={() => router.push(surahHref(n))}
          />
        ))}
      </View>
      <QuietLink title="Choose another surah" href="/tadabbur" />
    </>
  );
}

function Eyebrow({ children }: { children: string }) {
  const cloth = useOnCloth();
  return (
    <Text
      style={{
        color: cloth.soft,
        fontFamily: fonts.readMedium,
        fontSize: 14,
        lineHeight: 19,
      }}
    >
      {children}
    </Text>
  );
}

function LeadLine({ children }: { children: string }) {
  const cloth = useOnCloth();
  return (
    <Text style={{ color: cloth.soft, fontSize: 15.5, lineHeight: 22 }}>
      {children}
    </Text>
  );
}

function QuietLink({ title, href }: { title: string; href: Href }) {
  return (
    <QuietPress title={title} role="link" onPress={() => router.push(href)} />
  );
}

function QuietPress({
  title,
  role,
  hint,
  onPress,
}: {
  title: string;
  role: "link" | "button";
  hint?: string;
  onPress: () => void;
}) {
  const cloth = useOnCloth();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityHint={hint}
      onPress={onPress}
      style={{ justifyContent: "center", minHeight: 44 }}
    >
      {({ pressed }) => (
        <Text
          style={{
            color: cloth.soft,
            fontFamily: fonts.read,
            fontSize: 15,
            lineHeight: 21,
            opacity: pressed ? 0.7 : 1,
            textDecorationLine: "underline",
          }}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}
