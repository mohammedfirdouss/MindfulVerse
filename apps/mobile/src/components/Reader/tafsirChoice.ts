// Which tafsir the phone shows: Ibn Kathir in English or as-Sa'di in Arabic.
// Core keeps it in localStorage (MMKV on the phone, src/platform/storage.ts);
// this shares one live value, so a choice made in one place shows everywhere
// that is open.
import {
  getTafsirChoice,
  saveTafsirChoice,
} from "@mindfulverse/core/tafsirChoice";
import type { TafsirChoice } from "@mindfulverse/core/tafsirChoice";
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let current: TafsirChoice | undefined;

function read(): TafsirChoice {
  current ??= getTafsirChoice();
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setTafsirChoice(next: TafsirChoice): void {
  current = next;
  saveTafsirChoice(next);
  for (const l of listeners) {
    l();
  }
}

export function useTafsirChoice(): [TafsirChoice, (c: TafsirChoice) => void] {
  return [useSyncExternalStore(subscribe, read, read), setTafsirChoice];
}

export const TAFSIR_CHOICES = [
  { label: "Ibn Kathir (English)", value: "ibn-kathir" },
  { label: "As-Sa’di (Arabic)", value: "saadi" },
] as const satisfies readonly { label: string; value: TafsirChoice }[];

/** The scholar's name for headings: "As-Sa’di on 44:43 to 44:50". */
export function tafsirName(choice: TafsirChoice): string {
  return choice === "saadi" ? "As-Sa’di" : "Ibn Kathir";
}
