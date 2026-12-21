// Home's private rhythm as one quiet line. Computed on the device and never
// sent anywhere.
import { Text } from "../../ui";
import { HomeSection } from "./HomeSection";
import type { RhythmView } from "./weekModel";

export function WeekRhythm({ rhythm }: { rhythm: RhythmView }) {
  return (
    <HomeSection style={{ paddingTop: 16 }}>
      <Text variant="soft" style={{ fontSize: 15.5, lineHeight: 22 }}>
        {rhythm.line}
      </Text>
    </HomeSection>
  );
}
