import { Composition } from "remotion";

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
import { STAND_DURATION, STAND_FPS, StandLoop } from "./StandLoop";
import {
  START_CIRCLE_DURATION,
  START_CIRCLE_FPS,
  StartACircle,
} from "./StartACircle";
import { TEN_DURATION, TEN_FPS, TenMinutes } from "./TenMinutes";
import { UNDERSTAND_DURATION, UNDERSTAND_FPS, Understand } from "./Understand";
import { WHATS_NEW_DURATION, WHATS_NEW_FPS, WhatsNew } from "./WhatsNew";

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
      {/* Ten minutes: the surah in brief and Just write, on a rushed morning. */}
      <Composition
        id="TenMinutes"
        component={TenMinutes}
        durationInFrames={TEN_DURATION}
        fps={TEN_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      <Composition
        id="TenMinutesSilent"
        component={TenMinutes}
        durationInFrames={TEN_DURATION}
        fps={TEN_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: false }}
      />
      {/* Understand it before you reflect: the surah in brief and more. */}
      <Composition
        id="Understand"
        component={Understand}
        durationInFrames={UNDERSTAND_DURATION}
        fps={UNDERSTAND_FPS}
        width={1080}
        height={1920}
        defaultProps={{ withNasheed: true }}
      />
      <Composition
        id="UnderstandSilent"
        component={Understand}
        durationInFrames={UNDERSTAND_DURATION}
        fps={UNDERSTAND_FPS}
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
    </>
  );
}
