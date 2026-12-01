// Carousel slides (1080x1350): a quiet, centred, verse-first look. The Arabic
// is the hero in the app's mushaf face; the English, reference and credit
// sit below it; the mark closes every slide. Verse text is read from the
// app's data files, never typed here.
import { AbsoluteFill } from "remotion";

import { markBounds, markPath } from "../../../packages/core/brand";
import surah18 from "../../web/public/data/quran/18.json";
import surah94 from "../../web/public/data/quran/94.json";
import surahs from "../../web/public/data/surahs.json";
import { C, clothTile, F } from "./brand";
import { Fonts } from "./kit";

export type SlideId =
  | "anxious-cover"
  | "verse-94-5"
  | "kahf-cover"
  | "verse-18-10";

export const SLIDE_IDS: SlideId[] = [
  "anxious-cover",
  "verse-94-5",
  "kahf-cover",
  "verse-18-10",
];

export interface SlideProps {
  slide: SlideId;
  [key: string]: unknown;
}

interface Ayah {
  verseKey: string;
  ayah: number;
  arabic: string;
  translation: string;
}

const SURAH_TEXT: Record<number, Ayah[]> = { 18: surah18, 94: surah94 };

function verse(key: string): Ayah {
  const [s, a] = key.split(":").map(Number);
  const found = SURAH_TEXT[s]?.find((v) => v.ayah === a);
  if (!found) {
    throw new Error(`Verse ${key} is not loaded for the slides`);
  }
  return found;
}

const surahName = (n: number): string =>
  surahs.find((s) => s.number === n)?.name ?? `Surah ${n}`;

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const toArabicDigits = (n: number): string =>
  String(n)
    .split("")
    .map((d) => ARABIC_DIGITS[Number(d)])
    .join("");

const GLOW_INNER = "#2c3a86";
const COTTON_SOFT = "rgba(244, 245, 248, 0.82)";
const COTTON_FAINT = "rgba(244, 245, 248, 0.58)";
const COTTON_GHOST = "rgba(244, 245, 248, 0.4)";
const FRAME = "rgba(244, 245, 248, 0.18)";
const INSET = 48;

/** Deep indigo with a soft central glow, the adire motif barely there, and a
 *  fine inner frame with a diamond at each corner. */
function Ground() {
  const corner = (x: "left" | "right", y: "top" | "bottom") => (
    <div
      style={{
        [x]: INSET - 7,
        [y]: INSET - 7,
        background: C.indigoDeep,
        border: `1.5px solid rgba(244, 245, 248, 0.38)`,
        height: 14,
        position: "absolute",
        transform: "rotate(45deg)",
        width: 14,
      }}
    />
  );
  return (
    <>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 70% 55% at 50% 44%, ${GLOW_INNER} 0%, ${C.indigoDeep} 62%, #141c46 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: clothTile(C.cotton, 0.035, 120),
          backgroundSize: "120px 120px",
          // Clear around the words, the motif only towards the edges.
          maskImage:
            "radial-gradient(ellipse 62% 52% at 50% 46%, transparent 35%, #000 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 62% 52% at 50% 46%, transparent 35%, #000 100%)",
        }}
      />
      <div
        style={{
          border: `1.5px solid ${FRAME}`,
          inset: INSET,
          position: "absolute",
        }}
      />
      {corner("left", "top")}
      {corner("right", "top")}
      {corner("left", "bottom")}
      {corner("right", "bottom")}
    </>
  );
}

/** The تدبر mark, small, with the wordmark beside it. */
function Signature() {
  const b = markBounds();
  return (
    <div
      style={{
        alignItems: "center",
        bottom: INSET + 46,
        display: "flex",
        gap: 14,
        justifyContent: "center",
        left: 0,
        opacity: 0.6,
        position: "absolute",
        right: 0,
      }}
    >
      <svg
        width={40}
        height={40 * (b.height / b.width)}
        viewBox={`${b.minX} ${b.minY} ${b.width} ${b.height}`}
      >
        <path d={markPath()} fill={C.cotton} />
      </svg>
      <span
        style={{
          color: C.cotton,
          fontFamily: F.ui,
          fontSize: 27,
          fontWeight: 500,
          letterSpacing: 0.3,
        }}
      >
        MindfulVerse
      </span>
    </div>
  );
}

/** A short dye-rule: two fine lines meeting at a small diamond. */
function DyeRule() {
  const line = { background: COTTON_GHOST, height: 1.5, width: 64 };
  return (
    <div
      style={{
        alignItems: "center",
        display: "flex",
        gap: 14,
        justifyContent: "center",
      }}
    >
      <div style={line} />
      <div
        style={{
          background: "rgba(244, 245, 248, 0.6)",
          height: 9,
          transform: "rotate(45deg)",
          width: 9,
        }}
      />
      <div style={line} />
    </div>
  );
}

/** The verse-end marker as the mushaf face draws it: Uthmanic Hafs sets the
 *  ayah number in Arabic digits inside its own round ornament. */
function ayahEnd(n: number): string {
  return toArabicDigits(n);
}

function arabicSize(text: string): number {
  const len = text.length;
  if (len <= 40) {
    return 104;
  }
  if (len <= 90) {
    return 82;
  }
  return 66;
}

function VerseSlide({ verseKey }: { verseKey: string }) {
  const v = verse(verseKey);
  const [s] = v.verseKey.split(":").map(Number);
  return (
    <AbsoluteFill>
      <Ground />
      <AbsoluteFill
        style={{
          alignItems: "center",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "120px 130px 210px",
        }}
      >
        <div
          dir="rtl"
          lang="ar"
          style={{
            color: C.cotton,
            fontFamily: F.arabic,
            fontSize: arabicSize(v.arabic),
            lineHeight: 1.9,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          {`${v.arabic} ${ayahEnd(v.ayah)}`}
        </div>
        <div style={{ height: 44 }} />
        <DyeRule />
        <div style={{ height: 44 }} />
        <p
          style={{
            color: COTTON_SOFT,
            fontFamily: F.text,
            fontSize: v.translation.length > 80 ? 34 : 38,
            lineHeight: 1.5,
            margin: 0,
            maxWidth: 800,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          {v.translation}
        </p>
        <p
          style={{
            color: COTTON_FAINT,
            fontFamily: F.ui,
            fontSize: 26,
            fontWeight: 500,
            letterSpacing: 0.4,
            margin: "26px 0 0",
          }}
        >
          {`${surahName(s)} ${v.verseKey}`}
        </p>
      </AbsoluteFill>
      <p
        style={{
          bottom: INSET + 104,
          color: COTTON_GHOST,
          fontFamily: F.ui,
          fontSize: 18,
          left: 0,
          margin: 0,
          position: "absolute",
          right: 0,
          textAlign: "center",
        }}
      >
        Translation: The Clear Quran, Talal Itani
      </p>
      <Signature />
    </AbsoluteFill>
  );
}

function CoverSlide({
  lines,
  sub,
  arabicTitle,
}: {
  lines: [string, string];
  sub: string;
  /** A surah name set above the headline in the mushaf face. */
  arabicTitle?: string;
}) {
  return (
    <AbsoluteFill>
      <Ground />
      <div
        style={{
          border: "2px solid rgba(244, 245, 248, 0.07)",
          height: 560,
          left: "50%",
          position: "absolute",
          top: "45%",
          transform: "translate(-50%, -50%) rotate(45deg)",
          width: 560,
        }}
      />
      <div
        style={{
          border: "1.5px solid rgba(244, 245, 248, 0.05)",
          height: 470,
          left: "50%",
          position: "absolute",
          top: "45%",
          transform: "translate(-50%, -50%) rotate(45deg)",
          width: 470,
        }}
      />
      <AbsoluteFill
        style={{
          alignItems: "center",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          paddingBottom: 130,
        }}
      >
        {arabicTitle && (
          <div
            dir="rtl"
            lang="ar"
            style={{
              color: COTTON_SOFT,
              fontFamily: F.arabic,
              fontSize: 112,
              lineHeight: 1.3,
              marginBottom: 34,
            }}
          >
            {arabicTitle}
          </div>
        )}
        <h1
          style={{
            color: C.cotton,
            fontFamily: F.ui,
            fontSize: 80,
            fontWeight: 600,
            letterSpacing: -1,
            lineHeight: 1.12,
            margin: 0,
            textAlign: "center",
          }}
        >
          {lines[0]}
          <br />
          {lines[1]}
        </h1>
        <div style={{ height: 40 }} />
        <DyeRule />
        <div style={{ height: 34 }} />
        <p
          style={{
            color: COTTON_FAINT,
            fontFamily: F.text,
            fontSize: 32,
            margin: 0,
          }}
        >
          {sub}
        </p>
      </AbsoluteFill>
      <Signature />
    </AbsoluteFill>
  );
}

export function Slides({ slide }: SlideProps) {
  return (
    <AbsoluteFill style={{ background: C.indigoDeep }}>
      <Fonts />
      {slide === "anxious-cover" && (
        <CoverSlide
          lines={["Verses for when", "you feel anxious"]}
          sub="Swipe to sit with them"
        />
      )}
      {slide === "kahf-cover" && (
        <CoverSlide
          arabicTitle="ٱلۡكَهۡفِ"
          lines={["It’s Friday.", "Sit with Al-Kahf."]}
          sub="Four verses to carry into your day"
        />
      )}
      {slide === "verse-94-5" && <VerseSlide verseKey="94:5" />}
      {slide === "verse-18-10" && <VerseSlide verseKey="18:10" />}
    </AbsoluteFill>
  );
}
