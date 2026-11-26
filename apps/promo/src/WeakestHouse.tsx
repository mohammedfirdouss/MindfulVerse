// "The weakest house": a 9:16, 59-second piece on Al-Ankabut 29:41, episode 2
// of the verse-detail series after In groups. A spider drops in the dark and
// weaves a web across the things on a shelf we lean on (money, status,
// approval); the verse sits over the web; a breeze snaps it; Ibn Kathir
// likens it to holding on to a spider's web; the camera pulls back to a
// window at dawn. Eight scenes:
//   1-3  the thread, the weaving, the web across them all
//   4    29:41 in Arabic and English, over the web
//   5-6  the breeze, and Ibn Kathir
//   7-8  the window at dawn, and the close
// Verse text comes from apps/web/public/data/quran/29.json and the
// commentary from apps/web/public/data/tafsir/29.json, both verbatim. Sheikh
// Ahmad bin Talib bin Humaid recites 29:41 in full over its card; the night
// crickets fall silent under him and come back after.
import { AbsoluteFill, Audio, Easing, Sequence } from "remotion";

import surah29 from "../../web/public/data/quran/29.json";
import tafsir29 from "../../web/public/data/tafsir/29.json";
import { C, F } from "./brand";
import { House, between, onHub } from "./house/House";
import type { Camera, HouseState, SpiderState } from "./house/House";
import {
  HUB,
  RADIALS,
  RADIAL_COUNT,
  RING_SEGMENTS,
  radialPoint,
  ringTip,
} from "./house/Web";
import { Fonts, ease, prog, rise } from "./kit";
import {
  COMMENTARY_CREDIT,
  CRICKETS,
  CommentaryCard,
  Credit,
  EndCard,
  English,
  RECITATION_CREDIT,
  RECITE_LEAD,
  RECITE_TAIL,
  RECITE_VOLUME,
  TRANSLATION_CREDIT,
  VerseBlock,
  levelCurve,
  quoteFrom,
  recitation,
  sentencesOf,
  useArabicFont,
  verseOf,
} from "./series/cards";
import { Narration } from "./SitWith";
import { SceneStack, startsOf, totalOf } from "./threeKit";
import type { Scene, SceneProps } from "./threeKit";

export const HOUSE_FPS = 30;

/** The recording of 29:41 (public/audio/recitation), in seconds. */
const CLIP_41 = 19.28;
/** Frames of recitation in scene 4. */
const RECITED = Math.round(CLIP_41 * HOUSE_FPS);

/** Scene lengths in frames, scenes 1 to 8 (1,757 frames, 58.6 s); scene 4
 *  holds the verse card for his whole recitation. */
export const HOUSE_LENGTHS = [
  120,
  180,
  150,
  RECITE_LEAD + RECITED + RECITE_TAIL,
  180,
  240,
  150,
  120,
];
export const HOUSE_DURATION = totalOf(HOUSE_LENGTHS);

// ---- Text, verbatim from the app's data ----

const VERSE = verseOf(surah29, 41, "29");
const VERSE_EN = sentencesOf(VERSE.translation);
/** When each English sentence of 29:41 rises in scene 4. */
const VERSE_EN_AT = [20, 100, 135, 200];
if (VERSE_EN.length !== VERSE_EN_AT.length) {
  throw new Error(`29:41 now has ${VERSE_EN.length} sentences; retime scene 4`);
}
const IK_WEB = quoteFrom(
  tafsir29,
  "41",
  "like a person who holds on to a spider's web, who does not gain any benefit from that."
);

// ---- The room's states ----

const none = Array.from({ length: RADIAL_COUNT }, () => 0);
const all = Array.from({ length: RADIAL_COUNT }, () => 1);
const NO_GLOW = { coins: 0, phone: 0, trophy: 0 };

/** The web holds only by the phone's two top corners once the breeze has
 *  been through; every other radial snaps, money first. */
const HOLDS = RADIALS.map((a) => a.y === 1174);
const SNAP_ORDER = ["coins", "trophy", "shelf", "phone"];
const snapAt = (() => {
  let n = 0;
  const at = RADIALS.map(() => -1);
  for (const thing of SNAP_ORDER) {
    for (const [i, a] of RADIALS.entries()) {
      if (a.at === thing && !HOLDS[i]) {
        at[i] = 40 + n * 9;
        n += 1;
      }
    }
  }
  return at;
})();
const snapped = (t: number) =>
  snapAt.map((at) => (at < 0 ? 0 : prog(t, at, at + 30)));
const SNAPPED = snapped(10_000);

/** Camera zooms: close on the shelf, and the full shelf under the verse. */
const NEAR = 1.2;
const FULL = 1;
/** In close for the breeze, the hub raised so the hanging web has room. */
const BREEZE_CAM = onHub(NEAR, 1100);

const WOVEN: HouseState = {
  cam: onHub(FULL),
  dawn: 0,
  drop: null,
  glint: 0.35,
  glow: NO_GLOW,
  light: 1,
  spider: null,
  web: { radials: all, rings: RING_SEGMENTS, snaps: none, wind: 0 },
  webOpacity: 1,
};
const LOOSE: HouseState = {
  ...WOVEN,
  web: { ...WOVEN.web, snaps: SNAPPED, wind: 5 },
};

const AT_HUB: SpiderState = {
  angle: Math.PI,
  opacity: 1,
  walk: 0,
  x: HUB.x,
  y: HUB.y + 14,
};

/** Facing for a move from p to q (0 = up). */
const heading = (dx: number, dy: number) => Math.atan2(dx, -dy);

const linear = Easing.linear;

// ---- 1: the thread ----

function S1Thread({ t }: SceneProps) {
  // The zoomed camera puts world y 400 about 150 px into the frame.
  const y = 400 + (HUB.y - 400) * prog(t, 0, 100, ease.inOut);
  const state: HouseState = {
    ...WOVEN,
    cam: onHub(NEAR + 0.04 - 0.04 * prog(t, 0, 120, linear)),
    drop: { opacity: 1, y },
    light: 0.14 * prog(t, 80, 120, ease.inOut),
    spider: { ...AT_HUB, walk: t / 6, y: y + 14 },
    web: { ...WOVEN.web, radials: none, rings: 0 },
  };
  return <House state={state} />;
}

// ---- 2: the weaving ----

const LAY_FROM = 12;
const LAY_EACH = 14;
const LAY_OUT = 9;

function weaver(t: number): { radials: number[]; spider: SpiderState } {
  const radials = RADIALS.map((_, i) => {
    const w = LAY_FROM + i * LAY_EACH;
    return prog(t, w, w + LAY_OUT, ease.inOut);
  });
  const i = Math.floor((t - LAY_FROM) / LAY_EACH);
  if (i < 0 || i >= RADIAL_COUNT) {
    return { radials, spider: { ...AT_HUB, walk: t / 3 } };
  }
  const a = RADIALS[i];
  const w = LAY_FROM + i * LAY_EACH;
  const out = t < w + LAY_OUT;
  const p = out
    ? radials[i]
    : 1 - prog(t, w + LAY_OUT, w + LAY_EACH, ease.inOut);
  const dx = a.x - HUB.x;
  const dy = a.y - HUB.y;
  return {
    radials,
    spider: {
      angle: out ? heading(dx, dy) : heading(-dx, -dy),
      opacity: 1,
      walk: t * 1.4,
      x: HUB.x + dx * p,
      y: HUB.y + dy * p,
    },
  };
}

function S2Weave({ t }: SceneProps) {
  const { radials, spider } = weaver(t);
  const state: HouseState = {
    ...WOVEN,
    cam: onHub(NEAR - 0.05 * prog(t, 0, 180, linear)),
    drop: { opacity: 1 - 0.8 * prog(t, 8, 36), y: HUB.y },
    light: 0.14 + 0.86 * prog(t, 0, 40, ease.inOut),
    spider,
    web: { ...WOVEN.web, radials, rings: 0 },
  };
  return (
    <House state={state}>
      <Narration t={t} at={34} top={560}>
        We all lean on something.
      </Narration>
    </House>
  );
}

// ---- 3: across them all ----

const RING_FROM = 14;
const RING_TO = 132;
const WORDS = [
  { at: 12, text: "Money.", thing: "coins" },
  { at: 50, text: "Status.", thing: "trophy" },
  { at: 88, text: "Approval.", thing: "phone" },
] as const;

/** A thing glows from just before its word, then settles. */
const glowFor = (t: number, at: number, next: number | undefined) =>
  prog(t, at - 6, at + 12) *
  (next === undefined ? 1 : 1 - 0.65 * prog(t, next - 6, next + 12));

/** Before the rings, the spider walks from the hub to where they start. */
function toFirstRing(t: number): SpiderState {
  const start = radialPoint({ ...WOVEN.web, f: 0 }, 0, 0.9);
  const p = prog(t, 0, RING_FROM, ease.inOut);
  return {
    angle: heading(start.x - HUB.x, start.y - HUB.y),
    opacity: 1,
    walk: t * 1.4,
    x: HUB.x + (start.x - HUB.x) * p,
    y: HUB.y + (start.y - HUB.y) * p,
  };
}

function S3Across({ t }: SceneProps) {
  const rings = RING_SEGMENTS * prog(t, RING_FROM, RING_TO, linear);
  const web = { ...WOVEN.web, rings };
  const tip = ringTip({ ...web, f: 0 });
  const ahead = ringTip({
    ...web,
    f: 0,
    rings: Math.min(rings + 0.4, RING_SEGMENTS - 0.01),
  });
  const spider: SpiderState =
    t < RING_FROM
      ? toFirstRing(t)
      : tip && ahead
        ? {
            angle: heading(ahead.x - tip.x, ahead.y - tip.y),
            opacity: 1,
            walk: t * 1.2,
            x: tip.x,
            y: tip.y,
          }
        : AT_HUB;
  const glow = {
    coins: glowFor(t, WORDS[0].at, WORDS[1].at),
    phone: glowFor(t, WORDS[2].at, undefined),
    trophy: glowFor(t, WORDS[1].at, WORDS[2].at),
  };
  const state: HouseState = {
    ...WOVEN,
    cam: onHub(NEAR - 0.05 - 0.05 * prog(t, 0, 150, linear)),
    drop: { opacity: 0.2 * (1 - prog(t, 0, 40)), y: HUB.y },
    glow,
    spider,
    web,
  };
  return (
    <House state={state}>
      <div
        style={{
          color: C.nightInk,
          display: "grid",
          fontFamily: F.ui,
          fontSize: 100,
          fontWeight: 600,
          gap: 18,
          left: 80,
          letterSpacing: "-0.02em",
          lineHeight: 1.1,
          opacity: 1 - prog(t, 130, 146, ease.inOut),
          position: "absolute",
          right: 80,
          textAlign: "center",
          textShadow: "0 4px 30px rgba(10,12,30,0.65)",
          top: 460,
        }}
      >
        {WORDS.map((w) => (
          <div key={w.text} style={rise(t, w.at, 16)}>
            {w.text}
          </div>
        ))}
      </div>
    </House>
  );
}

// ---- 4: the verse, over the web ----

/** Where the verse block may sit: above the phone's top. */
const VERSE_TOP = 60;
const VERSE_BOTTOM = 1130;

function S4Verse({ t }: SceneProps) {
  const settle = prog(t, 0, 30, ease.inOut);
  const state: HouseState = {
    ...WOVEN,
    cam: onHub(NEAR - 0.1 - (NEAR - 0.1 - FULL) * settle),
    glint: 0.35 - 0.2 * settle,
    glow: {
      coins: 0.35 * (1 - settle),
      phone: 1 - settle,
      trophy: 0.35 * (1 - settle),
    },
    light: 1 - 0.5 * settle,
    spider: AT_HUB,
    web: { ...WOVEN.web, wind: 1.5 },
  };
  return (
    <House state={state}>
      <VerseBlock
        t={t}
        reference="Al-Ankabut 29:41"
        arabic={VERSE.arabic}
        top={VERSE_TOP}
        bottom={VERSE_BOTTOM}
      >
        {VERSE_EN.map((s, i) => (
          <English key={s} t={t} at={VERSE_EN_AT[i]}>
            {s}
          </English>
        ))}
      </VerseBlock>
      <Credit above={RECITATION_CREDIT}>{TRANSLATION_CREDIT}</Credit>
    </House>
  );
}

// ---- 5: the breeze ----

/** The spider leaves along the radial to the phone's top right corner. */
function leaving(t: number): SpiderState | null {
  const exit = RADIALS.findIndex((a) => a.x === 643);
  const a = RADIALS[exit];
  const p = prog(t, 12, 44, ease.inOut);
  const q = prog(t, 44, 64, ease.inOut);
  if (q >= 1) {
    return null;
  }
  const along = radialPoint(
    { radials: all, rings: RING_SEGMENTS, snaps: none, wind: 0, f: 0 },
    exit,
    p
  );
  return {
    angle: heading(a.x - HUB.x, a.y - HUB.y) * (1 - q),
    opacity: 1 - q,
    walk: t * 1.4,
    x: along.x + 40 * q,
    y: along.y - 110 * q,
  };
}

function S5Breeze({ t }: SceneProps) {
  const wind = 16 * prog(t, 0, 40) - 8 * prog(t, 140, 180, ease.inOut);
  const state: HouseState = {
    ...WOVEN,
    cam: between(onHub(FULL), BREEZE_CAM, prog(t, 0, 70, ease.inOut)),
    glint: 0.15 + 0.25 * prog(t, 0, 30),
    light: 0.5 + 0.35 * prog(t, 0, 30, ease.inOut),
    spider: leaving(t),
    web: { ...WOVEN.web, snaps: snapped(t), wind },
  };
  return <House state={state} />;
}

// ---- 6: Ibn Kathir ----

function S6Commentary({ t }: SceneProps) {
  const state: HouseState = {
    ...LOOSE,
    cam: between(BREEZE_CAM, onHub(NEAR), prog(t, 0, 40, ease.inOut)),
    glint: 0.4 - 0.25 * prog(t, 0, 30),
    light: 0.85 - 0.3 * prog(t, 0, 30, ease.inOut),
    web: { ...LOOSE.web, wind: 8 - 3 * prog(t, 0, 60) },
  };
  return (
    <House state={state}>
      <CommentaryCard t={t}>…{IK_WEB}</CommentaryCard>
      <Credit>{COMMENTARY_CREDIT}</Credit>
    </House>
  );
}

// ---- 7: the window at dawn ----

/** The pulled-back frame: the window at the top, the shelf at the bottom. */
const WIDE: Camera = { fx: 540, fy: 510, s: 0.5, sx: 540, sy: 960 };

function S7Dawn({ t }: SceneProps) {
  const state: HouseState = {
    ...LOOSE,
    cam: between(onHub(NEAR), WIDE, prog(t, 0, 100, ease.inOut)),
    dawn: prog(t, 10, 130, ease.inOut),
    glint: 0.15 + 0.35 * prog(t, 40, 120),
    light: 0.55 + 0.45 * prog(t, 0, 60),
  };
  return (
    <House state={state}>
      <Narration t={t} at={62} top={800} size={84}>
        What am I leaning on?
      </Narration>
    </House>
  );
}

// ---- 8: the close ----

function S8End({ t }: SceneProps) {
  return <EndCard t={t} />;
}

const SCENES: Scene[] = [
  S1Thread,
  S2Weave,
  S3Across,
  S4Verse,
  S5Breeze,
  S6Commentary,
  S7Dawn,
  S8End,
];

// ---- Sound: the recitation, and night crickets (public/audio/CREDITS.md) ----

const SECOND = HOUSE_FPS;
const STARTS = startsOf(HOUSE_LENGTHS);
/** He begins half a second into scene 4. */
const RECITE_AT = STARTS[3] + RECITE_LEAD;
const RECITE_END = RECITE_AT + CLIP_41 * SECOND;
const SOFT = 0.3;
/** Frame and level pairs: soft, silent by his first word, back after his
 *  last, then out at the end. */
export const houseVolume = levelCurve([
  [0, 0],
  [SECOND, SOFT],
  [RECITE_AT - SECOND, SOFT],
  [RECITE_AT, 0],
  [RECITE_END, 0],
  [RECITE_END + SECOND, SOFT],
  [HOUSE_DURATION - SECOND * 1.5, SOFT],
  [HOUSE_DURATION, 0],
]);

export function WeakestHouse() {
  useArabicFont(VERSE.arabic);
  return (
    <AbsoluteFill style={{ background: C.night }}>
      <Fonts />
      <Audio src={CRICKETS} volume={houseVolume} />
      <Sequence from={RECITE_AT} name="29:41">
        <Audio src={recitation(29, 41)} volume={RECITE_VOLUME} />
      </Sequence>
      <SceneStack scenes={SCENES} lengths={HOUSE_LENGTHS} credit={false} />
    </AbsoluteFill>
  );
}
