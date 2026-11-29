// "Understand it before you reflect": a 9:16 update in seven scenes, 40
// seconds, on Surah Al-Kahf. A long wall of commentary, then the introduction
// folded into its sections, "The surah in brief" opened part by part, "Just
// write" on a verse, and the whole-surah reflection at the end. Every screen
// is a capture of the live app (scripts/capture-understand.mjs); only the
// taps, rings and the typing are drawn on top.
import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";

import layout from "../public/screens/three/understand-layout.json";
import { C, Credit, Fonts, Screen, Touch, VH, ease, prog } from "./kit";
import {
  Caption,
  EndCard,
  Nasheed,
  Ring,
  SITE,
  SceneStack,
  StagePhone,
  Swap,
  TitleCard,
  TypedField,
  VerseCredit,
  ZOOM_X,
  Zoom,
  fullWidth,
  shot,
  totalOf,
} from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const UNDERSTAND_FPS = 30;

/** Scene lengths in frames, storyboard scenes 1 to 7 (1,200 frames, 40 s). */
const LENGTHS = [135, 135, 180, 210, 180, 150, 210] as const;
export const UNDERSTAND_DURATION = totalOf(LENGTHS);

/** The words typed into "Just write". */
const WRITTEN = "They left everything and trusted Allah. I want that trust.";

/** A quiet source line under the phone. */
function SourceLine({
  children,
  opacity = 1,
}: {
  children: ReactNode;
  opacity?: number;
}) {
  return (
    <Credit
      style={{
        left: 0,
        opacity,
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

function S1Title({ t }: SceneProps) {
  return (
    <TitleCard t={t}>
      You read the surah.
      <br />
      But do you know what it’s about?
    </TitleCard>
  );
}

/** The tall commentary capture (app px) and how far the scene glides. */
const WALL_HEIGHT = 2600;
const WALL_TRAVEL = WALL_HEIGHT - VH;

function S2Wall({ t }: SceneProps) {
  // One steady glide through the commentary, as if it never ends.
  const y = -WALL_TRAVEL * prog(t, 10, 130, ease.inOut);
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        Verse after verse of commentary.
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
        Open only the part you need.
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
        The whole surah, in brief.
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
  const TAP_AT = 30;
  const OPEN_AT = TAP_AT + 10;
  const TYPE_AT = OPEN_AT + 26;
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        Or just write.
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

function S6Reflect({ t }: SceneProps) {
  const select = layout.understandSelect;
  const TAP_AT = 34;
  const CHOSEN_AT = TAP_AT + 14;
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        Then reflect on the whole surah.
      </Caption>
      <StagePhone
        t={t}
        from="below"
        dim={prog(t, CHOSEN_AT + 10, CHOSEN_AT + 24) * 0.25}
      >
        <Swap
          a="understand-reflect"
          b="understand-chosen"
          t={t}
          at={CHOSEN_AT}
        />
        <Touch f={t} at={TAP_AT} rect={select} />
      </StagePhone>
      <Zoom
        crop={fullWidth(select.y - 64, select.h + 120)}
        x={ZOOM_X}
        y={860}
        t={t}
        at={CHOSEN_AT + 8}
      >
        <Screen src={shot("understand-chosen")} />
        <Ring t={t} at={CHOSEN_AT + 22} rect={select} pad={4} />
      </Zoom>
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
  S1Title,
  S2Wall,
  S3Intro,
  S4Brief,
  S5Write,
  S6Reflect,
  S7End,
];

export function Understand({ withNasheed }: { withNasheed: boolean }) {
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Fonts />
      {/* Vocals-only nasheed, CC BY 3.0 (public/audio/CREDITS.md). */}
      {withNasheed ? <Nasheed duration={UNDERSTAND_DURATION} /> : null}
      <SceneStack scenes={SCENES} lengths={LENGTHS} credit={withNasheed} />
    </AbsoluteFill>
  );
}
