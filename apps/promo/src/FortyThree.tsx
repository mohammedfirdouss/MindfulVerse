// "Forty-three more": a 9:16 update in six scenes, about 32 seconds. Ar-Rum
// 30:24 (lightning and rain) in the reader, its Deeper look showing
// "Mentioned elsewhere: Rain, in 43 other verses", the topic opened and
// scrolled to "Show all 43 verses", then a tap on Al-Baqarah 2:22 and the
// reader landing there. Every screen is a capture of the running app
// (scripts/capture-rain.mjs); only taps, rings and magnified views are drawn.
import { AbsoluteFill } from "remotion";

import layout from "../public/screens/three/rain-layout.json";
import { C, Fonts, Screen, Touch, prog } from "./kit";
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
  VerseCredit,
  ZOOM_X,
  Zoom,
  fullWidth,
  shot,
  totalOf,
} from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const FORTY_THREE_FPS = 30;

/** Scene lengths in frames, storyboard scenes 1 to 6 (about 32 s). */
const LENGTHS = [120, 180, 150, 210, 150, 160] as const;
export const FORTY_THREE_DURATION = totalOf(LENGTHS);

function S1Title({ t }: SceneProps) {
  return <TitleCard t={t}>One verse about rain.</TitleCard>;
}

/** The verse, with its translation magnified so it reads on a phone. */
function S2Verse({ t }: SceneProps) {
  const v = layout.rainVerse;
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <VerseCredit />
      <StagePhone t={t} from="below" dim={prog(t, 26, 40) * 0.25}>
        <Screen src={shot("rain-verse")} />
      </StagePhone>
      <Zoom
        crop={fullWidth(v.y - 8, v.h + 16)}
        x={ZOOM_X}
        y={760}
        t={t}
        at={30}
      >
        <Screen src={shot("rain-verse")} />
      </Zoom>
    </AbsoluteFill>
  );
}

function S3Mentioned({ t }: SceneProps) {
  const topic = layout.rainTopic;
  const OPEN_AT = 18;
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        The Qur’an speaks of it 43 more times.
      </Caption>
      <StagePhone t={t} dim={prog(t, OPEN_AT + 18, OPEN_AT + 32) * 0.25}>
        <Swap a="rain-verse" b="rain-sheet" t={t} at={OPEN_AT} />
      </StagePhone>
      <Zoom
        crop={fullWidth(topic.y - 64, 120)}
        x={ZOOM_X}
        y={1020}
        t={t}
        at={OPEN_AT + 24}
      >
        <Screen src={shot("rain-sheet")} />
        <Ring t={t} at={OPEN_AT + 50} rect={topic} pad={4} />
      </Zoom>
    </AbsoluteFill>
  );
}

function S4SideBySide({ t }: SceneProps) {
  const open = layout.rainTopic;
  const all = layout.rainShowAll;
  const NEXT_AT = 70;
  const LAST_AT = 135;
  const list =
    t < NEXT_AT + 20 ? (
      <Swap a="rain-sheet" b="rain-list-1" t={t} at={8} />
    ) : t < LAST_AT + 20 ? (
      <Swap a="rain-list-1" b="rain-list-2" t={t} at={NEXT_AT} />
    ) : (
      <Swap a="rain-list-2" b="rain-show-all" t={t} at={LAST_AT} />
    );
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Caption t={t} from={0} to={999}>
        Read them side by side.
      </Caption>
      <StagePhone t={t}>
        {list}
        <Touch f={t} at={2} rect={open} />
      </StagePhone>
      <Zoom
        crop={fullWidth(all.y - 70, 130)}
        x={ZOOM_X}
        y={1180}
        t={t}
        at={LAST_AT + 22}
      >
        <Screen src={shot("rain-show-all")} />
        <Ring t={t} at={LAST_AT + 40} rect={all} pad={6} />
      </Zoom>
    </AbsoluteFill>
  );
}

function S5Follow({ t }: SceneProps) {
  const link = layout.rainLink;
  const landed = layout.rainLanded;
  const SHOW_AT = 8;
  const TAP_AT = 46;
  const LAND_AT = TAP_AT + 12;
  const screen =
    t < LAND_AT ? (
      <Swap a="rain-show-all" b="rain-link" t={t} at={SHOW_AT} />
    ) : (
      <Swap a="rain-link" b="rain-landed" t={t} at={LAND_AT} />
    );
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <VerseCredit opacity={prog(t, LAND_AT, LAND_AT + 10)} />
      <Caption t={t} from={0} to={999}>
        Follow it wherever it goes.
      </Caption>
      <StagePhone t={t} dim={prog(t, LAND_AT + 14, LAND_AT + 28) * 0.25}>
        {screen}
        <Touch f={t} at={TAP_AT} rect={link} />
      </StagePhone>
      <Zoom
        crop={fullWidth(landed.y - 8, landed.h + 16)}
        x={ZOOM_X}
        y={1080}
        t={t}
        at={LAND_AT + 18}
      >
        <Screen src={shot("rain-landed")} />
      </Zoom>
    </AbsoluteFill>
  );
}

function S6End({ t, credit }: SceneProps) {
  return (
    <EndCard
      t={t}
      credit={credit}
      headline="Follow one theme through the whole Qur’an."
      headlineSize={84}
      linesTop={1130}
      lines={[{ link: true, text: SITE }]}
    />
  );
}

const SCENES: Scene[] = [
  S1Title,
  S2Verse,
  S3Mentioned,
  S4SideBySide,
  S5Follow,
  S6End,
];

export function FortyThree({ withNasheed }: { withNasheed: boolean }) {
  return (
    <AbsoluteFill style={{ background: C.cotton }}>
      <Fonts />
      {/* Vocals-only nasheed, CC BY 3.0 (public/audio/CREDITS.md). */}
      {withNasheed ? <Nasheed duration={FORTY_THREE_DURATION} /> : null}
      <SceneStack scenes={SCENES} lengths={LENGTHS} credit={withNasheed} />
    </AbsoluteFill>
  );
}
