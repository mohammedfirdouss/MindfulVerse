// "Why MindfulVerse exists", the detailed carousel: twelve slides (1080x1350)
// that walk through how the app helps you sit with the Qur'an, one feature a
// slide, each over a real capture of the live app (public/screens/three,
// scripts/capture-why2.mjs). Same quiet system as Why.tsx and Slides.tsx.
import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";

import { C, F } from "./brand";
import { Fonts } from "./kit";
import {
  Column,
  Device,
  DyeRule,
  FaintDiamond,
  FAINT,
  Ground,
  Headline,
  Lifted,
  MarkSvg,
  Signature,
  SOFT,
  Sub,
} from "./Why";

export const WHY2_IDS = [
  "01-cover",
  "02-gap",
  "03-one-surah",
  "04-background",
  "05-in-brief",
  "06-deeper-look",
  "07-themes",
  "08-topics",
  "09-reflect",
  "10-week-later",
  "11-circles",
  "12-close",
] as const;
export type Why2Id = (typeof WHY2_IDS)[number];

export interface Why2Props {
  slide: Why2Id;
  [key: string]: unknown;
}

type Region = [number, number, number, number];

/** Title and body above a lifted part of a real screen. */
function Feature({
  title,
  body,
  src,
  region,
  width = 760,
  glowAt = "50% 58%",
  fade = false,
}: {
  title: string;
  body: string;
  src: string;
  region: Region;
  width?: number;
  glowAt?: string;
  fade?: boolean;
}) {
  return (
    <>
      <Ground glowAt={glowAt} />
      <Column justify="flex-start" pad="118px 130px 0">
        <Headline size={58}>{title}</Headline>
        <div style={{ height: 18 }} />
        <Sub size={29}>{body}</Sub>
        <div style={{ height: 44 }} />
        <Lifted src={src} region={region} width={width} fade={fade} />
      </Column>
      <Signature />
    </>
  );
}

/** Title and body on the left, a real screen in a phone on the right. */
function SideBySide({
  title,
  body,
  src,
}: {
  title: string;
  body: string;
  src: string;
}) {
  return (
    <>
      <Ground glowAt="64% 50%" />
      <AbsoluteFill
        style={{
          alignItems: "center",
          display: "flex",
          flexDirection: "row",
          gap: 52,
          justifyContent: "center",
          padding: "110px 110px 190px 128px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", width: 440 }}>
          <Headline size={56} align="left">
            {title}
          </Headline>
          <div style={{ height: 30 }} />
          <DyeRule align="start" />
          <div style={{ height: 26 }} />
          <Sub size={29} align="left">
            {body}
          </Sub>
        </div>
        <Device src={src} width={340} />
      </AbsoluteFill>
      <Signature />
    </>
  );
}

function Cover() {
  return (
    <>
      <Ground />
      <FaintDiamond size={620} />
      <Column>
        <Headline size={84}>Why MindfulVerse exists</Headline>
        <div style={{ height: 26 }} />
        <p
          style={{
            color: SOFT,
            fontFamily: F.text,
            fontSize: 44,
            fontStyle: "italic",
            margin: 0,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          and how it helps you sit with the Qur’an
        </p>
        <div style={{ height: 56 }} />
        <DyeRule />
      </Column>
      <Signature />
    </>
  );
}

function Gap() {
  return (
    <>
      <Ground glowAt="50% 44%" />
      <Column pad="150px 150px 250px">
        <Headline size={66}>Reading a surah is one thing.</Headline>
        <div style={{ height: 54 }} />
        <DyeRule />
        <div style={{ height: 50 }} />
        <p
          style={{
            color: SOFT,
            fontFamily: F.text,
            fontSize: 46,
            fontStyle: "italic",
            lineHeight: 1.4,
            margin: 0,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          Understanding it, and letting it change your day, is another.
        </p>
      </Column>
      <Signature />
    </>
  );
}

function Close() {
  return (
    <>
      <Ground />
      <FaintDiamond size={540} top="38%" />
      <Column pad="140px 130px 140px">
        <Headline size={74}>Free. No ads. No AI writing.</Headline>
        <div style={{ height: 30 }} />
        <Sub size={34}>Every source credited:</Sub>
        <div style={{ height: 8 }} />
        <p
          style={{
            color: C.cotton,
            fontFamily: F.text,
            fontSize: 36,
            lineHeight: 1.45,
            margin: 0,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          Clear Quran, Ibn Kathir, Maududi, Al-Mukhtasar, QUL
        </p>
        <div style={{ height: 70 }} />
        <DyeRule />
        <div style={{ height: 70 }} />
        <MarkSvg width={100} />
        <div style={{ height: 22 }} />
        <span
          style={{
            color: C.cotton,
            fontFamily: F.ui,
            fontSize: 42,
            fontWeight: 600,
            letterSpacing: -0.4,
          }}
        >
          MindfulVerse
        </span>
        <div style={{ height: 12 }} />
        <span
          style={{
            color: FAINT,
            fontFamily: F.ui,
            fontSize: 31,
            fontWeight: 500,
          }}
        >
          mindfulverse.app
        </span>
      </Column>
    </>
  );
}

const SLIDES: Record<Why2Id, () => ReactNode> = {
  "01-cover": Cover,
  "02-gap": Gap,
  "03-one-surah": () => (
    <Feature
      title="Start with one surah."
      body="Pick a surah, or let a feeling choose one: Check‑in pairs how you feel with verses for that feeling."
      src="why2-checkin.png"
      region={[24, 430, 1122, 1090]}
      width={700}
    />
  ),
  "04-background": () => (
    <Feature
      title="Know its background."
      body="Every surah opens with Maududi’s introduction: why and when it was revealed, its name, its themes. Open only the part you need."
      src="why2-intro.png"
      region={[66, 170, 1038, 1000]}
      width={700}
      fade
    />
  ),
  "05-in-brief": () => (
    <Feature
      title="See the whole surah in brief."
      body="Al-Mukhtasar’s short explanations, part by part, so you grasp the surah before going verse by verse."
      src="why2-brief.png"
      region={[66, 70, 1038, 1020]}
      width={700}
      fade
    />
  ),
  "06-deeper-look": () => (
    <Feature
      title="Go deeper on any verse."
      body="Word by word meanings, a short explanation, Ibn Kathir’s commentary, and other verses on the same topic."
      src="why2-deeper-top.png"
      region={[0, 690, 1170, 1790]}
      width={560}
    />
  ),
  "07-themes": () => (
    <Feature
      title="Or start with a theme."
      body="A few verses on patience, gratitude, mercy and more, guided one step at a time."
      src="why2-themes.png"
      region={[24, 1262, 1122, 1066]}
      width={720}
    />
  ),
  "08-topics": () => (
    <Feature
      title="Find a topic across the Qur’an."
      body="Search the surahs’ titled passages, from patience to prayer, and open any of them."
      src="why2-topics.png"
      region={[24, 110, 1122, 1420]}
      width={640}
      fade
    />
  ),
  "09-reflect": () => (
    <SideBySide
      title="Then reflect."
      body="Four honest questions: how it made you feel, what it reminded you of, your takeaway, one thing you’ll do. Or just write."
      src="why2-reflect.png"
    />
  ),
  "10-week-later": () => (
    <Feature
      title="A week later, a gentle question."
      body="Did you do what you wrote? Yes, partly, or not yet. A nudge, never a guilt trip."
      src="followup-home.png"
      region={[66, 1426, 1038, 794]}
      width={760}
    />
  ),
  "11-circles": () => (
    <Feature
      title="Read together."
      body="Start a circle with family or friends: one surah, a portion a week, your reflections kept private."
      src="why2-circles.png"
      region={[66, 392, 1038, 1150]}
      width={760}
    />
  ),
  "12-close": Close,
};

export function WhyDetail({ slide }: Why2Props) {
  const Slide = SLIDES[slide];
  return (
    <AbsoluteFill style={{ background: C.indigoDeep, overflow: "hidden" }}>
      <Fonts />
      <Slide />
    </AbsoluteFill>
  );
}
