import { Composition, Still } from "remotion";

import { CARD_IDS, Cards } from "./Cards";
import type { CardProps } from "./Cards";
import { Curated, CURATED_POST1, CURATED_POST2 } from "./Curated";
import { DAY_DURATION, DAY_FPS, DayInTheLife } from "./DayInTheLife";
import { DEEPER_DURATION, DEEPER_FPS, DeeperLook } from "./DeeperLook";
import { EXPLAINER_DURATION, EXPLAINER_FPS, Explainer } from "./Explainer";
import { DURATION, FPS, HeartPromo } from "./HeartPromo";
import {
  ONE_SURAH_DURATION,
  ONE_SURAH_FPS,
  OneSurahOneWeek,
} from "./OneSurahOneWeek";
import { PASSAGES_DURATION, PASSAGES_FPS, Passages } from "./Passages";
import { ReadTogether, TOGETHER_DURATION, TOGETHER_FPS } from "./ReadTogether";
import { SIT_DURATION, SIT_FPS, SitWith } from "./SitWith";
import { SLIDE_IDS, Slides } from "./Slides";
import { STAND_DURATION, STAND_FPS, StandLoop } from "./StandLoop";
import {
  START_CIRCLE_DURATION,
  START_CIRCLE_FPS,
  StartACircle,
} from "./StartACircle";
import { ThankYou } from "./ThankYou";
import { WHATS_NEW_DURATION, WHATS_NEW_FPS, WhatsNew } from "./WhatsNew";
import { WHY_IDS, Why } from "./Why";
import { WHY2_IDS, WhyDetail } from "./WhyDetail";
import {
  POST1_IDS,
  POST2_IDS,
  REEL_DURATION,
  REEL_FPS,
  WhyReel,
  WhySplit,
} from "./WhySplit";

const StoryCard = (p: CardProps) => <Cards {...p} story />;
const FeedCard = (p: CardProps) => <Cards {...p} story={false} />;

export function Root() {
  return (
    <>
      <Composition
        id="HeartPromo"
        component={HeartPromo}
        durationInFrames={DURATION}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="HeartPromoSilent"
        component={HeartPromo}
        durationInFrames={DURATION}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* Real app screens from scripts/capture-screens.mjs; silent. */}
      <Composition
        id="DayInTheLife"
        component={DayInTheLife}
        durationInFrames={DAY_DURATION}
        fps={DAY_FPS}
        width={1080}
        height={1920}
      />
      {/* What's new (circles first): screens from scripts/capture-whatsnew.mjs. */}
      <Composition
        id="WhatsNew"
        component={WhatsNew}
        durationInFrames={WHATS_NEW_DURATION}
        fps={WHATS_NEW_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="WhatsNewSilent"
        component={WhatsNew}
        durationInFrames={WHATS_NEW_DURATION}
        fps={WHATS_NEW_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* One surah, one week: screens from scripts/capture-three.mjs. */}
      <Composition
        id="OneSurahOneWeek"
        component={OneSurahOneWeek}
        durationInFrames={ONE_SURAH_DURATION}
        fps={ONE_SURAH_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="OneSurahOneWeekSilent"
        component={OneSurahOneWeek}
        durationInFrames={ONE_SURAH_DURATION}
        fps={ONE_SURAH_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* The exhibition stand loop: silent, and the end runs into the start. */}
      <Composition
        id="StandLoop"
        component={StandLoop}
        durationInFrames={STAND_DURATION}
        fps={STAND_FPS}
        width={1920}
        height={1080}
        defaultProps={{ vertical: false }}
      />
      <Composition
        id="StandLoopVertical"
        component={StandLoop}
        durationInFrames={STAND_DURATION}
        fps={STAND_FPS}
        width={1080}
        height={1920}
        defaultProps={{ vertical: true }}
      />
      {/* Start a circle in three steps. */}
      <Composition
        id="StartACircle"
        component={StartACircle}
        durationInFrames={START_CIRCLE_DURATION}
        fps={START_CIRCLE_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="StartACircleSilent"
        component={StartACircle}
        durationInFrames={START_CIRCLE_DURATION}
        fps={START_CIRCLE_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* Deeper look and the tidier commentary. */}
      <Composition
        id="DeeperLook"
        component={DeeperLook}
        durationInFrames={DEEPER_DURATION}
        fps={DEEPER_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="DeeperLookSilent"
        component={DeeperLook}
        durationInFrames={DEEPER_DURATION}
        fps={DEEPER_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* Read together: weekly verses, counts, questions, QR, In short. */}
      <Composition
        id="ReadTogether"
        component={ReadTogether}
        durationInFrames={TOGETHER_DURATION}
        fps={TOGETHER_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="ReadTogetherSilent"
        component={ReadTogether}
        durationInFrames={TOGETHER_DURATION}
        fps={TOGETHER_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* Sit with the Qur'an: the character story of the recent features. */}
      <Composition
        id="SitWith"
        component={SitWith}
        durationInFrames={SIT_DURATION}
        fps={SIT_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="SitWithSilent"
        component={SitWith}
        durationInFrames={SIT_DURATION}
        fps={SIT_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* Passage by passage: the titled passage map in the reader. */}
      <Composition
        id="Passages"
        component={Passages}
        durationInFrames={PASSAGES_DURATION}
        fps={PASSAGES_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* For adding a sound from TikTok, Reels or CapCut when posting. */}
      <Composition
        id="PassagesSilent"
        component={Passages}
        durationInFrames={PASSAGES_DURATION}
        fps={PASSAGES_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* What the app is, in a minute. */}
      <Composition
        id="Explainer"
        component={Explainer}
        durationInFrames={EXPLAINER_DURATION}
        fps={EXPLAINER_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      {/* No music: a voiceover is recorded over this one. */}
      <Composition
        id="ExplainerSilent"
        component={Explainer}
        durationInFrames={EXPLAINER_DURATION}
        fps={EXPLAINER_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {CARD_IDS.map((id) => (
        <Still
          key={`${id}-story`}
          id={`card-${id}-story`}
          component={StoryCard}
          width={1080}
          height={1920}
          defaultProps={{ card: id }}
        />
      ))}
      {CARD_IDS.map((id) => (
        <Still
          key={`${id}-feed`}
          id={`card-${id}-feed`}
          component={FeedCard}
          width={1080}
          height={1350}
          defaultProps={{ card: id }}
        />
      ))}
      {SLIDE_IDS.map((id) => (
        <Still
          key={`slide-${id}`}
          id={`slide-${id}`}
          component={Slides}
          width={1080}
          height={1350}
          defaultProps={{ slide: id }}
        />
      ))}
      {WHY_IDS.map((id) => (
        <Still
          key={`why-${id}`}
          id={`why-${id}`}
          component={Why}
          width={1080}
          height={1350}
          defaultProps={{ slide: id }}
        />
      ))}
      <Still
        id="thank-you-feed"
        component={ThankYou}
        width={1080}
        height={1350}
        defaultProps={{ story: false }}
      />
      <Still
        id="thank-you-story"
        component={ThankYou}
        width={1080}
        height={1920}
        defaultProps={{ story: true }}
      />
      {POST1_IDS.map((id) => (
        <Still
          key={`p1-${id}`}
          id={`p1-${id}`}
          component={WhySplit}
          width={1080}
          height={1350}
          defaultProps={{ slide: `p1-${id}` as const }}
        />
      ))}
      {POST2_IDS.map((id) => (
        <Still
          key={`p2-${id}`}
          id={`p2-${id}`}
          component={WhySplit}
          width={1080}
          height={1350}
          defaultProps={{ slide: `p2-${id}` as const }}
        />
      ))}
      {CURATED_POST1.map((id) => (
        <Still
          key={`c1-${id}`}
          id={`c1-${id}`}
          component={Curated}
          width={1080}
          height={1350}
          defaultProps={{ slide: `c1-${id}` as const }}
        />
      ))}
      {CURATED_POST2.map((id) => (
        <Still
          key={`c2-${id}`}
          id={`c2-${id}`}
          component={Curated}
          width={1080}
          height={1350}
          defaultProps={{ slide: `c2-${id}` as const }}
        />
      ))}
      <Still
        id="c-thanks-feed"
        component={Curated}
        width={1080}
        height={1350}
        defaultProps={{ slide: "c-thanks-feed" as const }}
      />
      <Still
        id="c-thanks-story"
        component={Curated}
        width={1080}
        height={1920}
        defaultProps={{ slide: "c-thanks-story" as const }}
      />
      <Composition
        id="WhyReel"
        component={WhyReel}
        durationInFrames={REEL_DURATION}
        fps={REEL_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      <Composition
        id="WhyReelSilent"
        component={WhyReel}
        durationInFrames={REEL_DURATION}
        fps={REEL_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {WHY2_IDS.map((id) => (
        <Still
          key={`why2-${id}`}
          id={`why2-${id}`}
          component={WhyDetail}
          width={1080}
          height={1350}
          defaultProps={{ slide: id }}
        />
      ))}
    </>
  );
}
