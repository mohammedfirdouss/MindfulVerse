import { parseVerseId, verseId } from "@mindfulverse/core/divisions";
import { getLastRead } from "@mindfulverse/core/progress";
import { useLayoutEffect, useRef } from "react";

const AFTER_POPSTATE_MS = 30;
const LAND_TOP = 40;

/** A verse's element in either reader view. Surah pages use plain "v{ayah}"
 *  ids in the translation view; `pageSurah` names the surah those belong to. */
export function findVerseElement(
  surah: number,
  ayah: number,
  pageSurah: number | null
): HTMLElement | null {
  return (
    document.getElementById(verseId(surah, ayah)) ??
    (surah === pageSurah ? document.getElementById(`v${ayah}`) : null)
  );
}

/** Where a jump to a verse lands: in the Tafsir view, the top of its group,
 *  which says which verses the text covers. */
export function landingFor(verse: HTMLElement): Element {
  return verse.closest(".tafsir-part") ?? verse;
}

/** The last-read verse; in the Tafsir view, only if its group is the one on
 *  screen, else that group's first verse. */
function verseToHold(
  pageSurah: number | null
): { surah: number; ayah: number } | null {
  const last = getLastRead();
  const part = [...document.querySelectorAll(".tafsir-part")].find(
    (p) => p.getBoundingClientRect().bottom > LAND_TOP
  );
  if (!part) {
    return last;
  }
  const el = last && findVerseElement(last.surah, last.ayah, pageSurah);
  if (last && el && part.contains(el)) {
    return last;
  }
  const first = parseVerseId(part.querySelector(".rv")?.id ?? "");
  const surah = first?.surah ?? pageSurah;
  return first && surah !== null ? { ayah: first.ayah, surah } : last;
}

/** Switching Translation / Reading re-renders every verse at a new height.
 *  Call the returned function just before the switch: the last-read verse
 *  then stays where it was on screen. */
export function useHoldVerse(
  view: unknown,
  pageSurah: number | null
): () => void {
  const held = useRef<{ surah: number; ayah: number; top: number } | null>(
    null
  );

  useLayoutEffect(() => {
    const at = held.current;
    if (!at) {
      return;
    }
    const restore = () => {
      const el = findVerseElement(at.surah, at.ayah, pageSurah);
      if (el) {
        window.scrollBy(0, el.getBoundingClientRect().top - at.top);
      }
    };
    restore();
    // The settings sheet steps history back as it closes, and the browser
    // then restores the old scroll offset. Put the verse back once after it.
    let timer: number | undefined;
    const onPop = () => {
      timer = window.setTimeout(restore, AFTER_POPSTATE_MS);
    };
    window.addEventListener("popstate", onPop, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("popstate", onPop);
    };
  }, [view, pageSurah]);

  return () => {
    const at = verseToHold(pageSurah);
    const el = at && findVerseElement(at.surah, at.ayah, pageSurah);
    if (!(at && el)) {
      held.current = null;
      return;
    }
    const { bottom, top } = el.getBoundingClientRect();
    // Deep in a long commentary its verse is far above: bring it back in view.
    held.current = { ...at, top: bottom < 0 ? LAND_TOP : top };
  };
}
