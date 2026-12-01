// The two carousels (and the thank-you card) in the app's own look: the
// cotton ground with the adire band along the top, the indigo cloth panel of
// the surah title plate, Outfit headlines, Literata lines, and real screens
// set as clean app cards. Post 1 is a sequence, so it carries diamond
// numerals; Post 2 is a set of features, so it doesn't.
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";

import { bandTile, C, clothTile, F } from "./brand";
import { Fonts } from "./kit";
import { MarkSvg } from "./Why";

type Region = [number, number, number, number];

/** Captures are 390x844 CSS px at 3x (1170x2532). */
const CAP_W = 1170;
const CAP_H = 2532;

const W = 1080;
/** The margin grid every slide aligns to. */
const M = 96;
const BAND = 36;
const ON_CLOTH = "#fbf7ec";
const ON_CLOTH_SOFT = "#d6d9ea";
const CARD_SHADOW =
  "0 28px 64px rgba(27, 37, 89, 0.10), 0 3px 10px rgba(27, 37, 89, 0.06)";

// ---- Pieces ----

function Ground({ height }: { height: number }) {
  return (
    <>
      <AbsoluteFill style={{ background: C.cotton }} />
      <div
        style={{
          backgroundImage: bandTile(C.indigo, "#f5efe2", BAND),
          backgroundRepeat: "repeat-x",
          height: BAND,
          left: 0,
          position: "absolute",
          right: 0,
          top: 0,
        }}
      />
      <div style={{ height }} />
    </>
  );
}

/** The indigo cloth panel of the app's surah title plate. */
function Cloth({
  children,
  style,
}: {
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: C.indigoDeep,
        backgroundImage: clothTile("#f5efe2", 0.07, 132),
        backgroundSize: "132px 132px",
        borderRadius: 24,
        boxShadow: CARD_SHADOW,
        color: ON_CLOTH,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        position: "absolute",
        textAlign: "center",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** The app's diamond numeral (solid indigo, cotton figure). */
function Numeral({ n }: { n: number }) {
  return (
    <div
      style={{
        alignItems: "center",
        background: C.indigo,
        clipPath: "polygon(50% 0, 100% 50%, 50% 100%, 0 50%)",
        color: C.raised,
        display: "flex",
        fontFamily: F.ui,
        fontSize: 26,
        fontWeight: 600,
        height: 64,
        justifyContent: "center",
        position: "absolute",
        right: M,
        top: 96,
        width: 64,
      }}
    >
      {n}
    </div>
  );
}

/** A thin line with a centred diamond, in the given colour. */
function DyeRule({
  color,
  width = 72,
  align = "center",
}: {
  color: string;
  width?: number;
  align?: "center" | "start";
}) {
  const line = { background: color, height: 2, opacity: 0.55, width };
  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        gap: 14,
        justifyContent: align === "center" ? "center" : "flex-start",
      }}
    >
      {align === "center" && <div style={line} />}
      <div
        style={{
          background: color,
          height: 10,
          opacity: 0.8,
          transform: "rotate(45deg)",
          width: 10,
        }}
      />
      <div style={line} />
    </div>
  );
}

function Footer({ bottom = 58 }: { bottom?: number }) {
  return (
    <div
      style={{
        alignItems: "center",
        bottom,
        display: "flex",
        gap: 12,
        justifyContent: "center",
        left: 0,
        position: "absolute",
        right: 0,
      }}
    >
      <MarkSvg width={34} color={C.inkFaint} />
      <span
        style={{
          color: C.inkFaint,
          fontFamily: F.ui,
          fontSize: 25,
          fontWeight: 500,
        }}
      >
        MindfulVerse
      </span>
    </div>
  );
}

const headline = (size: number, color: string): CSSProperties => ({
  color,
  fontFamily: F.ui,
  fontSize: size,
  fontWeight: 600,
  letterSpacing: -1,
  lineHeight: 1.12,
  margin: 0,
  textWrap: "balance",
});

const line = (size: number, color: string, italic = false): CSSProperties => ({
  color,
  fontFamily: F.text,
  fontSize: size,
  fontStyle: italic ? "italic" : "normal",
  lineHeight: 1.45,
  margin: 0,
  textWrap: "balance",
});

/** A region of a real capture, set as a clean app card. */
function Card({
  src,
  region,
  width,
  fade = false,
}: {
  src: string;
  region: Region;
  width: number;
  fade?: boolean;
}) {
  const [x, y, w, h] = region;
  const scale = width / w;
  const mask = fade
    ? {
        WebkitMaskImage: "linear-gradient(to bottom, #000 80%, transparent)",
        maskImage: "linear-gradient(to bottom, #000 80%, transparent)",
      }
    : {};
  return (
    <div
      style={{
        background: C.raised,
        border: `1.5px solid ${C.line}`,
        borderRadius: 22,
        boxShadow: CARD_SHADOW,
        height: h * scale,
        overflow: "hidden",
        position: "relative",
        width,
      }}
    >
      <div style={{ inset: 0, position: "absolute", ...mask }}>
        <Img
          src={staticFile(`screens/three/${src}`)}
          style={{
            height: CAP_H * scale,
            left: -x * scale,
            position: "absolute",
            top: -y * scale,
            width: CAP_W * scale,
          }}
        />
      </div>
    </div>
  );
}

// ---- Feature slides ----

interface Feature {
  title: string;
  body: string;
  crops: { src: string; region: Region; fade?: boolean }[];
}

const FEATURES = {
  checkin: {
    body: "Check-in pairs a feeling with verses for it.",
    crops: [
      { region: [36, 340, 1098, 620], src: "why2-checkin-chips.png" },
      { region: [36, 1296, 1098, 920], src: "why2-checkin.png" },
    ],
    title: "Start with how you feel.",
  },
  circles: {
    body: "One surah, a portion a week, questions to share.",
    crops: [{ region: [96, 730, 980, 548], src: "why2-circles.png" }],
    title: "Read together in a circle.",
  },
  deeper: {
    body: "Plus a short explanation, Ibn Kathir and related verses.",
    crops: [{ region: [36, 930, 1098, 440], src: "why2-deeper-top.png" }],
    title: "Word by word, on any verse.",
  },
  themes: {
    body: "A few verses on patience, gratitude, mercy and more.",
    crops: [{ region: [24, 1520, 1122, 446], src: "why2-themes.png" }],
    title: "Or start with a theme.",
  },
  topics: {
    body: "Search the titled passages, from patience to prayer.",
    crops: [{ region: [24, 470, 1122, 690], src: "why2-topics.png" }],
    title: "Find a topic across the Qur’an.",
  },
  understand: {
    body: "Why it was revealed, then the whole surah in brief.",
    crops: [
      { fade: true, region: [36, 40, 1098, 1380], src: "why2-understand.png" },
    ],
    title: "Understand it first.",
  },
  weekLater: {
    body: "A week later, MindfulVerse asks if you did.",
    crops: [{ region: [66, 1636, 1038, 400], src: "followup-home.png" }],
    title: "Write what it means to you.",
  },
} satisfies Record<string, Feature>;
type FeatureId = keyof typeof FEATURES;

/** The block (title, line, cards) sits centred between these. */
const BLOCK_TOP = 150;
const BLOCK_BOTTOM = 1350 - 140;
/** Room the title and line take above the cards. */
const TEXT_ROOM = 260;
const CARD_GAP = 28;

function FeatureSlide({ id, n }: { id: FeatureId; n?: number }) {
  const f: Feature = FEATURES[id];
  const maxW = W - 2 * M;
  const ratio = f.crops.reduce((s, c) => s + c.region[3] / c.region[2], 0);
  const avail =
    BLOCK_BOTTOM - BLOCK_TOP - TEXT_ROOM - CARD_GAP * (f.crops.length - 1);
  const width = Math.min(maxW, avail / ratio);
  return (
    <>
      <Ground height={0} />
      {n ? <Numeral n={n} /> : null}
      <div
        style={{
          bottom: 1350 - BLOCK_BOTTOM,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          left: M,
          position: "absolute",
          right: M,
          top: BLOCK_TOP,
        }}
      >
        <div style={{ paddingRight: n ? 96 : 0 }}>
          <h1 style={headline(64, C.indigoDeep)}>{f.title}</h1>
          <div style={{ height: 22 }} />
          <p style={line(33, C.inkSoft)}>{f.body}</p>
        </div>
        <div style={{ height: 64 }} />
        <div
          style={{
            alignSelf: "center",
            display: "flex",
            flexDirection: "column",
            gap: CARD_GAP,
          }}
        >
          {f.crops.map((c) => (
            <Card
              key={c.src}
              src={c.src}
              region={c.region}
              width={width}
              fade={c.fade}
            />
          ))}
        </div>
      </div>
      <Footer />
    </>
  );
}

// ---- Cloth slides ----

const PANEL = { left: M, right: M };

function Hook() {
  return (
    <>
      <Ground height={0} />
      <Numeral n={1} />
      <Cloth style={{ ...PANEL, bottom: 170, padding: "0 96px", top: 200 }}>
        <h1 style={headline(84, ON_CLOTH)}>
          When did a verse last stay with you all day?
        </h1>
        <div style={{ height: 56 }} />
        <DyeRule color={ON_CLOTH_SOFT} />
      </Cloth>
      <Footer />
    </>
  );
}

function Gap() {
  return (
    <>
      <Ground height={0} />
      <Numeral n={2} />
      <div style={{ left: M, position: "absolute", right: M + 96, top: 196 }}>
        <h1 style={headline(72, C.indigoDeep)}>
          Reading a surah is one thing.
        </h1>
      </div>
      <Cloth
        style={{
          ...PANEL,
          alignItems: "flex-start",
          bottom: 170,
          padding: "0 88px",
          textAlign: "left",
          top: 520,
        }}
      >
        <DyeRule color={ON_CLOTH_SOFT} align="start" />
        <div style={{ height: 44 }} />
        <p style={line(54, ON_CLOTH, true)}>
          Understanding it, and letting it change your day, is another.
        </p>
      </Cloth>
      <Footer />
    </>
  );
}

function InsideCover() {
  return (
    <>
      <Ground height={0} />
      <Cloth style={{ ...PANEL, bottom: 170, padding: "0 96px", top: 200 }}>
        <p style={{ ...line(34, ON_CLOTH_SOFT), marginBottom: 30 }}>
          What’s inside
        </p>
        <h1 style={headline(96, ON_CLOTH)}>MindfulVerse</h1>
        <div style={{ height: 56 }} />
        <DyeRule color={ON_CLOTH_SOFT} />
      </Cloth>
      <Footer />
    </>
  );
}

const SOURCES =
  "Sources: The Clear Quran by Talal Itani, Ibn Kathir, Tafhim al‑Qur’an by Maududi, Al-Mukhtasar, the Quranic Universal Library.";

function Close({ n }: { n?: number }) {
  return (
    <>
      <Ground height={0} />
      {n ? <Numeral n={n} /> : null}
      <Cloth style={{ ...PANEL, height: 560, padding: "0 96px", top: 200 }}>
        <h1 style={headline(82, ON_CLOTH)}>Free. No ads. No AI writing.</h1>
        <div style={{ height: 48 }} />
        <DyeRule color={ON_CLOTH_SOFT} />
      </Cloth>
      <div
        style={{
          alignItems: "center",
          display: "flex",
          flexDirection: "column",
          left: 0,
          position: "absolute",
          right: 0,
          top: 840,
        }}
      >
        <MarkSvg width={92} color={C.indigo} />
        <div style={{ height: 22 }} />
        <span style={{ ...headline(44, C.indigoDeep), letterSpacing: -0.4 }}>
          MindfulVerse
        </span>
        <div style={{ height: 8 }} />
        <span
          style={{
            color: C.indigo,
            fontFamily: F.ui,
            fontSize: 32,
            fontWeight: 500,
          }}
        >
          mindfulverse.app
        </span>
      </div>
      <p
        style={{
          ...line(20, C.inkFaint),
          bottom: 60,
          left: M,
          position: "absolute",
          right: M,
          textAlign: "center",
        }}
      >
        {SOURCES}
      </p>
    </>
  );
}

// ---- Thank-you ----

function Thanks({ story }: { story: boolean }) {
  const top = story ? 330 : 200;
  const panelH = story ? 900 : 620;
  return (
    <>
      <Ground height={0} />
      <Cloth style={{ ...PANEL, height: panelH, padding: "0 80px", top }}>
        <div
          dir="rtl"
          lang="ar"
          style={{
            color: ON_CLOTH,
            fontFamily: F.arabic,
            fontSize: story ? 112 : 100,
            lineHeight: 1.6,
          }}
        >
          جَزَاكُمُ ٱللَّهُ خَيْرًا
        </div>
        <div style={{ height: 36 }} />
        <DyeRule color={ON_CLOTH_SOFT} />
        <div style={{ height: 44 }} />
        <h1 style={headline(story ? 76 : 70, ON_CLOTH)}>
          Exciting updates coming soon.
        </h1>
      </Cloth>
      <p
        style={{
          ...line(story ? 42 : 38, C.inkSoft, true),
          left: M + 40,
          position: "absolute",
          right: M + 40,
          textAlign: "center",
          top: top + panelH + (story ? 70 : 56),
        }}
      >
        JazakumAllahu khayran for being on this journey with us.
      </p>
      <Footer bottom={story ? 270 : 58} />
    </>
  );
}

// ---- Registry ----

export const CURATED_POST1 = [
  "01-hook",
  "02-gap",
  "03-understand",
  "04-week-later",
  "05-close",
] as const;
export const CURATED_POST2 = [
  "01-cover",
  "02-checkin",
  "03-deeper-look",
  "04-themes",
  "05-topics",
  "06-circles",
  "07-close",
] as const;
export type CuratedId =
  | `c1-${(typeof CURATED_POST1)[number]}`
  | `c2-${(typeof CURATED_POST2)[number]}`
  | "c-thanks-feed"
  | "c-thanks-story";

const SLIDES: Record<CuratedId, () => ReactNode> = {
  "c-thanks-feed": () => <Thanks story={false} />,
  "c-thanks-story": () => <Thanks story />,
  "c1-01-hook": Hook,
  "c1-02-gap": Gap,
  "c1-03-understand": () => <FeatureSlide id="understand" n={3} />,
  "c1-04-week-later": () => <FeatureSlide id="weekLater" n={4} />,
  "c1-05-close": () => <Close n={5} />,
  "c2-01-cover": InsideCover,
  "c2-02-checkin": () => <FeatureSlide id="checkin" />,
  "c2-03-deeper-look": () => <FeatureSlide id="deeper" />,
  "c2-04-themes": () => <FeatureSlide id="themes" />,
  "c2-05-topics": () => <FeatureSlide id="topics" />,
  "c2-06-circles": () => <FeatureSlide id="circles" />,
  "c2-07-close": () => <Close />,
};

export interface CuratedProps {
  slide: CuratedId;
  [key: string]: unknown;
}

export function Curated({ slide }: CuratedProps) {
  const Slide = SLIDES[slide];
  return (
    <AbsoluteFill style={{ background: C.cotton, overflow: "hidden" }}>
      <Fonts />
      <Slide />
    </AbsoluteFill>
  );
}
