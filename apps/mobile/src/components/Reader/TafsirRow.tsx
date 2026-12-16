import {
  tafsirHeading,
  tafsirReadingLine,
} from "@mindfulverse/core/tafsirGroup";
import type { Ayah } from "@mindfulverse/core/types";
import { memo } from "react";
import { View } from "react-native";

import { space } from "../../theme";
import type { ReadingChunk } from "./chunks";
import { ReadingParagraph } from "./ReadingParagraph";
import { TafsirExcerpt } from "./TafsirExcerpt";
import { TafsirLine } from "./TafsirGroup";

const OPENING_CHARS = 1400;

/** Tafsir view (web TafsirText): the verses explained together, then Ibn
 *  Kathir's words on them. */
export const TafsirRow = memo(
  ({
    chunk,
    text,
    scale,
    activeAyah,
    reciting,
    onSelect,
    onArabicLayout,
  }: {
    chunk: ReadingChunk;
    text: string | null;
    scale: number;
    activeAyah: number | null;
    reciting: { ayah: number; words: readonly number[] } | null;
    onSelect: (a: Ayah) => void;
    /** Where the Arabic sits in the row, so recitation can follow it. */
    onArabicLayout: (key: string, top: number, bottom: number) => void;
  }) => (
    <View
      style={{ gap: space.md, paddingBottom: space.xl, paddingTop: space.md }}
    >
      <TafsirLine>
        {tafsirReadingLine(chunk.ayahs) ?? tafsirHeading(chunk.ayahs)}
      </TafsirLine>
      <View
        onLayout={(e) => {
          const { height, y } = e.nativeEvent.layout;
          onArabicLayout(chunk.key, y, y + height);
        }}
      >
        <ReadingParagraph
          chunk={chunk}
          scale={scale}
          activeAyah={activeAyah}
          reciting={reciting}
          onSelect={onSelect}
        />
      </View>
      {text ? (
        <TafsirExcerpt
          text={text}
          limit={OPENING_CHARS}
          scale={scale}
          moreLabel={`Read the full commentary, ${tafsirHeading(chunk.ayahs)}`}
        />
      ) : null}
    </View>
  )
);
