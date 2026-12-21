// Which tafsir "Deeper look" shows: Ibn Kathir in English or as-Sa'di in
// Arabic. Kept on this device only, like the reading size.

export type TafsirChoice = "ibn-kathir" | "saadi";

const KEY = "mindfulverse.tafsir.v1";

export function getTafsirChoice(): TafsirChoice {
  try {
    return localStorage.getItem(KEY) === "saadi" ? "saadi" : "ibn-kathir";
  } catch {
    return "ibn-kathir";
  }
}

export function saveTafsirChoice(choice: TafsirChoice): void {
  try {
    localStorage.setItem(KEY, choice);
  } catch {
    /* storage unavailable: the choice lasts this visit */
  }
}
