// Arabic names and words people search for, and the English the translation
// (Clear Quran) uses for them: "Musa" finds "Moses". Every target below was
// checked against the bundled translation. Only a whole query is matched, so
// "isa" as part of a longer word is never expanded.

const ALIASES: Record<string, readonly string[]> = {
  alyasa: ["Elisha"],
  allah: ["God"],
  ayyub: ["Job"],
  dawood: ["David"],
  dawud: ["David"],
  dhulqarnain: ["Zul-Qarnain"],
  dhulqarnayn: ["Zul-Qarnain"],
  firaun: ["Pharaoh"],
  firawn: ["Pharaoh"],
  harun: ["Aaron"],
  haroon: ["Aaron"],
  ibrahim: ["Abraham"],
  idris: ["Enoch"],
  ilyas: ["Elijah", "Elias"],
  injil: ["Gospel"],
  isa: ["Jesus"],
  ishaq: ["Isaac"],
  ismail: ["Ishmael"],
  jahannam: ["Hell"],
  jannah: ["Paradise", "Garden"],
  jibreel: ["Gabriel"],
  jibril: ["Gabriel"],
  madinah: ["Medina"],
  madyan: ["Median"],
  majuj: ["Magog"],
  makkah: ["Mecca"],
  maryam: ["Mary"],
  mikail: ["Michael"],
  musa: ["Moses"],
  nuh: ["Noah"],
  salah: ["prayer"],
  salat: ["prayer"],
  salih: ["Saleh"],
  sawm: ["fasting"],
  shaitan: ["Satan"],
  shaytan: ["Satan"],
  iblis: ["Satan"],
  sulaiman: ["Solomon"],
  sulayman: ["Solomon"],
  tawrah: ["Torah"],
  tawrat: ["Torah"],
  thamud: ["Thamood"],
  yahya: ["John"],
  yajuj: ["Gog"],
  yaqub: ["Jacob"],
  yunus: ["Jonah"],
  yusuf: ["Joseph"],
  zabur: ["Psalms"],
  zakah: ["charity", "alms"],
  zakaria: ["Zechariah"],
  zakariya: ["Zechariah"],
  zakariyya: ["Zechariah"],
  zakat: ["charity", "alms"],
};

/** Lowercase, accents and marks dropped, and only letters kept:
 *  "Fir'awn", "Dhul-Qarnain" and "Ibrāhīm" all fold. */
function foldName(s: string): string {
  return s
    .normalize("NFD")
    .replaceAll(/\p{M}/gu, "")
    .replaceAll(/[^\p{L}]/gu, "")
    .toLowerCase();
}

/** The translation's words to search as well, or none. */
export function alsoSearch(term: string): string[] {
  return [...(ALIASES[foldName(term)] ?? [])];
}
