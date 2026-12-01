// A thank-you and "updates coming" card, in the same quiet system as Why.tsx:
// deep indigo, faint adire, a diamond-cornered frame, the mark at the bottom.
// The Arabic du'a leads; the English headline and thanks follow.
import { AbsoluteFill } from "remotion";

import { C, F } from "./brand";
import { Fonts } from "./kit";
import {
  Column,
  DyeRule,
  FaintDiamond,
  Ground,
  Headline,
  Signature,
  SOFT,
} from "./Why";

export interface ThankYouProps {
  story: boolean;
  [key: string]: unknown;
}

export function ThankYou({ story }: ThankYouProps) {
  return (
    <AbsoluteFill style={{ background: C.indigoDeep, overflow: "hidden" }}>
      <Fonts />
      <Ground glowAt="50% 46%" />
      <FaintDiamond size={story ? 760 : 640} top="46%" />
      {/* The story size keeps text clear of the top and bottom 250px. */}
      <Column pad={story ? "270px 110px 330px" : "130px 120px 230px"}>
        <p
          dir="rtl"
          lang="ar"
          style={{
            color: C.cotton,
            fontFamily: F.arabic,
            fontSize: story ? 104 : 94,
            lineHeight: 1.6,
            margin: 0,
            textAlign: "center",
          }}
        >
          جزاكم الله خيرا
        </p>
        <div style={{ height: story ? 44 : 34 }} />
        <DyeRule />
        <div style={{ height: story ? 56 : 46 }} />
        <Headline size={story ? 80 : 72}>
          Exciting updates coming soon.
        </Headline>
        <div style={{ height: story ? 30 : 24 }} />
        <p
          style={{
            color: SOFT,
            fontFamily: F.text,
            fontSize: story ? 42 : 38,
            fontStyle: "italic",
            lineHeight: 1.45,
            margin: 0,
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          JazakumAllahu khayran for being on this journey with us.
        </p>
      </Column>
      {story ? (
        <div
          style={{
            inset: 0,
            position: "absolute",
            transform: "translateY(-170px)",
          }}
        >
          <Signature />
        </div>
      ) : (
        <Signature />
      )}
    </AbsoluteFill>
  );
}
