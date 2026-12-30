import { Composition } from "remotion";

import { ANTS_DURATION, ANTS_FPS, AntWhoSpoke } from "./AntWhoSpoke";
import { DAY_DURATION, DAY_FPS, DayInTheLife } from "./DayInTheLife";
import { DEEPER_DURATION, DEEPER_FPS, DeeperLook } from "./DeeperLook";
import { EXPLAINER_DURATION, EXPLAINER_FPS, Explainer } from "./Explainer";
import { FOR_YOU_DURATION, FOR_YOU_FPS, ForYou } from "./ForYou";
import { DURATION, FPS, HeartPromo } from "./HeartPromo";
import { GROUPS_DURATION, GROUPS_FPS, InGroups } from "./InGroups";
import {
  ManWhoSaidIEarnedIt,
  QARUN_DURATION,
  QARUN_FPS,
} from "./ManWhoSaidIEarnedIt";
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
import { TAFSIR_DURATION, TAFSIR_FPS, TafsirSaadi } from "./TafsirSaadi";
import { BEE_DURATION, BEE_FPS, TheBee } from "./TheBee";
import { GARDENS_DURATION, GARDENS_FPS, TwoGardens } from "./TwoGardens";
import { HOUSE_DURATION, HOUSE_FPS, WeakestHouse } from "./WeakestHouse";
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
      {/* What's new (circles first). */}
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
      {/* One surah, one week. */}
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
      {/* In groups: Az-Zumar 39:71-73, captures from scripts/capture-groups.mjs. */}
      <Composition
        id="InGroups"
        component={InGroups}
        durationInFrames={GROUPS_DURATION}
        fps={GROUPS_FPS}
        width={1080}
        height={1920}
      />
      {/* The weakest house: Al-Ankabut 29:41, episode 2 of the verse series. */}
      <Composition
        id="WeakestHouse"
        component={WeakestHouse}
        durationInFrames={HOUSE_DURATION}
        fps={HOUSE_FPS}
        width={1080}
        height={1920}
      />
      {/* The ant who spoke: An-Naml 27:17-19, episode 3 of the verse series. */}
      <Composition
        id="AntWhoSpoke"
        component={AntWhoSpoke}
        durationInFrames={ANTS_DURATION}
        fps={ANTS_FPS}
        width={1080}
        height={1920}
      />
      {/* Two gardens: Al-Kahf 18:32-42, episode 5 of the verse series. */}
      <Composition
        id="TwoGardens"
        component={TwoGardens}
        durationInFrames={GARDENS_DURATION}
        fps={GARDENS_FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="ManWhoSaidIEarnedIt"
        component={ManWhoSaidIEarnedIt}
        durationInFrames={QARUN_DURATION}
        fps={QARUN_FPS}
        width={1080}
        height={1920}
      />
      <Composition
        id="TheBee"
        component={TheBee}
        durationInFrames={BEE_DURATION}
        fps={BEE_FPS}
        width={1080}
        height={1920}
      />
      {/* For you: An-Nahl's gifts, the bee's mountain homes, 16:18. */}
      <Composition
        id="ForYou"
        component={ForYou}
        durationInFrames={FOR_YOU_DURATION}
        fps={FOR_YOU_FPS}
        width={1080}
        height={1920}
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
      {/* As-Sa'di in Arabic beside Ibn Kathir, over the night crickets. */}
      <Composition
        id="TafsirSaadi"
        component={TafsirSaadi}
        durationInFrames={TAFSIR_DURATION}
        fps={TAFSIR_FPS}
        width={1080}
        height={1920}
      />
    </>
  );
}
