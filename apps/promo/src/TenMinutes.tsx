// "Ten minutes": a 9:16 story in seven scenes, 38 seconds, built from a
// tester's own words ("mostly you want to do this in the morning, and
// sometimes I'm rushing"). An illustrated dawn (no people) frames four real
// captures of the live app on Surah Al-Kahf: too much commentary, then the
// introduction's one section, the surah in brief, and one line of "Just
// write". The clock moves from 6:52 to 7:02.
import { AbsoluteFill, interpolate } from "remotion";

import layout from "../public/screens/three/understand-layout.json";
import { clothTile } from "./brand";
import { C, Credit, Fonts, Screen, Touch, VH, ease, prog } from "./kit";
import {
  Caption,
  EndCard,
  Nasheed,
  SITE,
  SceneStack,
  StagePhone,
  Swap,
  TypedField,
  VerseCredit,
  ZOOM_X,
  Zoom,
  fullWidth,
  shot,
  totalOf,
} from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const TEN_FPS = 30;

/** Scene lengths in frames, storyboard scenes 1 to 7 (1,140 frames, 38 s). */
const LENGTHS = [120, 120, 180, 210, 180, 150, 180] as const;
export const TEN_DURATION = totalOf(LENGTHS);

/** The one line typed into "Just write". */
const WRITTEN = "Be patient with what I don’t understand yet.";

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Blend two #rrggbb colours. */
function blend(from: string, to: string, k: number): string {
  const p = (h: string, i: number) => Number.parseInt(h.slice(i, i + 2), 16);
  const c = [1, 3, 5].map((i) =>
    Math.round(mix(p(from, i), p(to, i), k))
      .toString(16)
      .padStart(2, "0")
  );
  return `#${c.join("")}`;
}

interface MorningProps {
  t: number;
  /** 0 is first light, 1 is full morning. */
  light: number;
  /** Clock time as hour and minute. */
  hour: number;
  minute: number;
  /** 1 is a full mug, 0.5 half. */
  mug: number;
  /** How lit the phone's screen is, 0 to 1. */
  screen: number;
}

/** The wall clock: a ring of ticks and two hands. */
function Clock({ hour, minute }: { hour: number; minute: number }) {
  const minuteDeg = minute * 6;
  const hourDeg = ((hour % 12) + minute / 60) * 30;
  const R = 104;
  return (
    <svg
      width={260}
      height={260}
      viewBox="-130 -130 260 260"
      style={{ left: 742, position: "absolute", top: 560 }}
    >
      <circle
        r={R + 14}
        fill={C.raised}
        stroke={C.indigoDeep}
        strokeWidth={8}
      />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1={0}
          y1={-R + 4}
          x2={0}
          y2={-R + (i % 3 === 0 ? 26 : 16)}
          stroke={C.indigo}
          strokeWidth={i % 3 === 0 ? 7 : 4}
          strokeLinecap="round"
          transform={`rotate(${i * 30})`}
        />
      ))}
      <line
        x1={0}
        y1={10}
        x2={0}
        y2={-56}
        stroke={C.indigoDeep}
        strokeWidth={10}
        strokeLinecap="round"
        transform={`rotate(${hourDeg})`}
      />
      <line
        x1={0}
        y1={14}
        x2={0}
        y2={-86}
        stroke={C.indigoDeep}
        strokeWidth={6}
        strokeLinecap="round"
        transform={`rotate(${minuteDeg})`}
      />
      <circle r={8} fill={C.indigo} />
    </svg>
  );
}

/** The window: sky brightening behind two panes, an adire curtain edge. */
function Window({ light, drift }: { light: number; drift: number }) {
  const top = blend(C.indigoDeep, "#c9d3f2", light);
  const low = blend("#3b4aa0", "#fbf3e3", light);
  return (
    <div
      style={{
        height: 800,
        left: 110,
        position: "absolute",
        top: 470,
        transform: `translateX(${drift * -10}px)`,
        width: 540,
      }}
    >
      <div
        style={{
          background: `linear-gradient(180deg, ${top} 0%, ${low} 100%)`,
          border: `14px solid ${C.raised}`,
          borderRadius: 6,
          boxShadow: `0 0 0 3px ${C.line}`,
          inset: 0,
          overflow: "hidden",
          position: "absolute",
        }}
      >
        {/* A low sun, rising a little as the light comes. */}
        <div
          style={{
            background: blend("#f6d9a8", "#fff3d6", light),
            borderRadius: "50%",
            filter: "blur(2px)",
            height: 120,
            left: 300,
            opacity: 0.35 + light * 0.6,
            position: "absolute",
            top: 470 - light * 110,
            width: 120,
          }}
        />
        {/* Far rooftops. */}
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 512 612"
          preserveAspectRatio="none"
          style={{ inset: 0, position: "absolute" }}
        >
          <path
            d="M0 520 L60 520 L60 470 L120 470 L120 500 L190 500 L190 440 L250 440 L250 490 L330 490 L330 455 L400 455 L400 505 L512 505 L512 612 L0 612Z"
            fill={blend("#1f2a6b", "#9aa7d8", light)}
          />
        </svg>
        {/* The window's cross bar. */}
        <div
          style={{
            background: C.raised,
            bottom: 0,
            left: "50%",
            position: "absolute",
            top: 0,
            transform: "translateX(-50%)",
            width: 12,
          }}
        />
        <div
          style={{
            background: C.raised,
            height: 12,
            left: 0,
            position: "absolute",
            right: 0,
            top: "46%",
          }}
        />
      </div>
      {/* Adire curtain edge on the left. */}
      <div
        style={{
          backgroundColor: C.indigo,
          backgroundImage: clothTile(C.cotton, 0.16, 64),
          borderRadius: "0 0 18px 0",
          bottom: -40,
          left: -70,
          position: "absolute",
          top: -40,
          width: 110,
        }}
      />
    </div>
  );
}

/** A mug with gently rising steam. `level` 1 is full. */
function Mug({ t, level }: { t: number; level: number }) {
  return (
    <div style={{ left: 250, position: "absolute", top: 1376 }}>
      {/* Steam: three soft wisps rising and fading in turn. */}
      <svg
        width={200}
        height={260}
        viewBox="0 0 200 260"
        style={{
          left: 0,
          overflow: "visible",
          position: "absolute",
          top: -230,
        }}
      >
        {[0, 1, 2].map((i) => {
          const cycle = ((t + i * 24) % 72) / 72;
          const sway = Math.sin((t + i * 30) / 14) * 10;
          return (
            <path
              key={i}
              d={`M${50 + i * 36} 230 C${70 + i * 36 + sway} 190, ${30 + i * 36 - sway} 150, ${50 + i * 36} 110 S${70 + i * 36 + sway} 50, ${50 + i * 36} 20`}
              fill="none"
              stroke={C.inkFaint}
              strokeWidth={10}
              strokeLinecap="round"
              opacity={Math.sin(cycle * Math.PI) * 0.5 * (0.35 + level * 0.65)}
              transform={`translate(0 ${-cycle * 40})`}
            />
          );
        })}
      </svg>
      <svg width={220} height={200} viewBox="0 0 220 200">
        <path
          d="M150 60 C210 60 210 140 150 140"
          fill="none"
          stroke={C.indigo}
          strokeWidth={16}
        />
        <path
          d="M10 30 L160 30 L148 180 Q146 196 128 196 L42 196 Q24 196 22 180Z"
          fill={C.indigo}
        />
        <ellipse cx={85} cy={30} rx={75} ry={14} fill={C.indigoDeep} />
        <ellipse
          cx={85}
          cy={30 + (1 - level) * 24}
          rx={64 - (1 - level) * 6}
          ry={10}
          fill="#6b4a32"
        />
        {/* A small adire diamond on the mug. */}
        <path
          d="M85 92 L105 112 L85 132 L65 112Z"
          fill="none"
          stroke={C.cotton}
          strokeWidth={5}
        />
      </svg>
    </div>
  );
}

/** The phone lying on the table, its screen lit or dimmed. */
function TablePhone({ screen }: { screen: number }) {
  return (
    <div
      style={{
        left: 560,
        perspective: 900,
        position: "absolute",
        top: 1466,
      }}
    >
      <div
        style={{
          background: C.ink,
          borderRadius: 34,
          height: 160,
          padding: 10,
          transform: "rotateX(58deg) rotateZ(-12deg)",
          width: 330,
        }}
      >
        <div
          style={{
            background: blend("#0d0f18", C.wash, screen),
            borderRadius: 26,
            boxShadow: `0 0 ${40 * screen}px ${blend("#000000", "#e3e7f4", screen)}`,
            height: "100%",
            width: "100%",
          }}
        />
      </div>
    </div>
  );
}

/** The whole illustrated room, in three layers that drift apart a little. */
function Morning({ t, light, hour, minute, mug, screen }: MorningProps) {
  const drift = prog(t, 0, 150, ease.inOut);
  return (
    <AbsoluteFill
      style={{
        background: blend("#d8dcea", C.cotton, light),
        overflow: "hidden",
      }}
    >
      <Window light={light} drift={drift} />
      <div
        style={{
          inset: 0,
          position: "absolute",
          transform: `translateX(${drift * -4}px)`,
        }}
      >
        <Clock hour={hour} minute={minute} />
      </div>
      {/* The table. */}
      <div
        style={{
          background: `linear-gradient(180deg, ${blend("#3a2c22", "#6f5442", light)} 0%, ${blend("#241a14", "#4a382b", light)} 100%)`,
          bottom: 0,
          left: 0,
          position: "absolute",
          right: 0,
          top: 1576,
        }}
      />
      <div
        style={{
          background: blend("#4a382b", "#8a6a53", light),
          height: 26,
          left: 0,
          position: "absolute",
          right: 0,
          top: 1566,
        }}
      />
      <div
        style={{
          inset: 0,
          position: "absolute",
          transform: `translateX(${drift * 8}px)`,
        }}
      >
        <Mug t={t} level={mug} />
        <TablePhone screen={screen} />
      </div>
    </AbsoluteFill>
  );
}

/** A quiet source line under the phone. */
function SourceLine({ children }: { children: string }) {
  return (
    <Credit
      style={{
        left: 0,
        position: "absolute",
        right: 0,
        textAlign: "center",
        top: 1850,
      }}
    >
      {children}
    </Credit>
  );
}

function S1Dawn({ t }: SceneProps) {
  return (
    <AbsoluteFill>
      <Morning
        t={t}
        light={interpolate(t, [0, 120], [0.05, 0.35], {
          extrapolateRight: "clamp",
        })}
        hour={6}
        minute={52}
        mug={1}
        screen={prog(t, 50, 80)}
      />
      <Caption t={t} from={8} to={999}>
        Ten minutes before the day starts.
      </Caption>
    </AbsoluteFill>
  );
}

const WALL_HEIGHT = 2600;
const WALL_TRAVEL = WALL_HEIGHT - VH;

function S2Wall({ t }: SceneProps) {
  // Fast, as if there is far more than the morning allows.
  const y = -WALL_TRAVEL * prog(t, 6, 110, ease.inOut);
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        Not enough time for all of this.
      </Caption>
      <StagePhone t={t} from="below">
        <Screen src={shot("understand-wall")} y={y} />
      </StagePhone>
      <SourceLine>Commentary: Tafsir Ibn Kathir</SourceLine>
    </AbsoluteFill>
  );
}

function S3Intro({ t }: SceneProps) {
  const head = layout.understandWhy;
  const TAP_AT = 40;
  const OPEN_AT = TAP_AT + 10;
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        Just the part you need today.
      </Caption>
      <StagePhone t={t} dim={prog(t, OPEN_AT + 16, OPEN_AT + 30) * 0.25}>
        <Swap a="understand-intro" b="understand-why" t={t} at={OPEN_AT} />
        <Touch f={t} at={TAP_AT} rect={head} />
      </StagePhone>
      <Zoom
        crop={fullWidth(head.y - 8, 300)}
        x={ZOOM_X}
        y={880}
        t={t}
        at={OPEN_AT + 18}
      >
        <Screen src={shot("understand-why")} />
      </Zoom>
      <SourceLine>Introduction: Tafhim al‑Qur’an by Maududi</SourceLine>
    </AbsoluteFill>
  );
}

function S4Brief({ t }: SceneProps) {
  const brief = layout.understandBrief;
  const part = layout.understandPart;
  const open = layout.understandPartOpen;
  const TAP_BRIEF = 30;
  const OPEN_BRIEF = TAP_BRIEF + 10;
  const TAP_PART = 92;
  const OPEN_PART = TAP_PART + 10;
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        The whole surah, in short.
      </Caption>
      <StagePhone
        t={t}
        from="below"
        dim={prog(t, OPEN_PART + 16, OPEN_PART + 30) * 0.25}
      >
        <Screen src={shot("understand-brief-folded")} />
        <Screen
          src={shot("understand-brief-open")}
          opacity={prog(t, OPEN_BRIEF, OPEN_BRIEF + 8)}
        />
        <Screen
          src={shot("understand-part")}
          opacity={prog(t, OPEN_PART, OPEN_PART + 8)}
        />
        <Touch f={t} at={TAP_BRIEF} rect={brief} />
        <Touch f={t} at={TAP_PART} rect={part} />
      </StagePhone>
      <Zoom
        crop={fullWidth(open.y - 8, 320)}
        x={ZOOM_X}
        y={900}
        t={t}
        at={OPEN_PART + 18}
      >
        <Screen src={shot("understand-part")} />
      </Zoom>
      <SourceLine>Explanations: Al‑Mukhtasar fi Tafsir al‑Qur’an</SourceLine>
    </AbsoluteFill>
  );
}

function S5Write({ t }: SceneProps) {
  const just = layout.understandJust;
  const box = layout.understandBox;
  const TAP_AT = 26;
  const OPEN_AT = TAP_AT + 10;
  const TYPE_AT = OPEN_AT + 20;
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        One line is enough.
      </Caption>
      <StagePhone t={t} dim={prog(t, TYPE_AT - 10, TYPE_AT + 4) * 0.25}>
        <Swap
          a="understand-questions"
          b="understand-write"
          t={t}
          at={OPEN_AT}
        />
        <Touch f={t} at={TAP_AT} rect={just} />
        {t >= TYPE_AT - 4 ? (
          <TypedField rect={box} text={WRITTEN} t={t} from={TYPE_AT} />
        ) : null}
      </StagePhone>
      <Zoom
        crop={fullWidth(box.y - 34, box.h + 50)}
        x={ZOOM_X}
        y={900}
        t={t}
        at={TYPE_AT - 8}
      >
        <Screen src={shot("understand-write")} />
        <TypedField rect={box} text={WRITTEN} t={t} from={TYPE_AT} />
      </Zoom>
      <VerseCredit />
    </AbsoluteFill>
  );
}

function S6After({ t }: SceneProps) {
  return (
    <AbsoluteFill>
      <Morning
        t={t + 150}
        light={interpolate(t, [0, 150], [0.75, 1], {
          extrapolateRight: "clamp",
        })}
        hour={7}
        minute={2}
        mug={0.5}
        screen={1 - prog(t, 40, 90, ease.inOut)}
      />
      <Caption t={t} from={10} to={999}>
        Ten minutes. You sat with it.
      </Caption>
    </AbsoluteFill>
  );
}

function S7End({ t, credit }: SceneProps) {
  return (
    <EndCard
      t={t}
      credit={credit}
      headline="Understand it."
      lines={[{ text: "Then sit with it." }, { link: true, text: SITE }]}
    />
  );
}

const SCENES: Scene[] = [
  S1Dawn,
  S2Wall,
  S3Intro,
  S4Brief,
  S5Write,
  S6After,
  S7End,
];

export function TenMinutes({ withNasheed }: { withNasheed: boolean }) {
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Fonts />
      {/* Vocals-only nasheed, CC BY 3.0 (public/audio/CREDITS.md). */}
      {withNasheed ? <Nasheed duration={TEN_DURATION} /> : null}
      <SceneStack scenes={SCENES} lengths={LENGTHS} credit={withNasheed} />
    </AbsoluteFill>
  );
}
