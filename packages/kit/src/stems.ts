import type { Lang } from "./language.ts";
import { plainText } from "./matching.ts";

/** Only the small letters and digits of a word, without accents. */
export const bare = (text: string): string => plainText(text).replace(/[^\p{L}\p{N}]+/gu, "");

/** The longest come first. */
const CS_ENDINGS = "atech atum ami emi ovi ove ech ach ich eho emu ych ymi ou um em im am mi a e i o u y".split(" ");
const HR_ENDINGS = "ovima evima ama ima ovi evi ova eva ove eve om em og oj ih im ju a e i o u".split(" ");

/**
 * What is left of a word without its ending, in every way that is possible. Two forms of one word share at least
 * one of these. It is rough on purpose: it is for rules about clues, where a false
 * alarm costs one more try. For answers use `sameText`, which is strict.
 */
export function stems(word: string, lang: Lang): readonly string[] {
  const key = lang + word;
  let known = found.get(key);
  if (!known) {
    if (found.size >= MOST_FOUND) found.clear();
    known = findStems(word, lang);
    found.set(key, known);
  }
  return known;
}

/** Bots compare hundreds of words in one step, always the same ones. */
const found = new Map<string, readonly string[]>();
const MOST_FOUND = 10_000;

function findStems(word: string, lang: Lang): string[] {
  const w = bare(word);
  const all = new Set([w]);
  if (lang === "cs") {
    // Drop the mobile e in words like "domek" and "domku".
    if (w.length >= 5 && w.endsWith("ek")) all.add(`${w.slice(0, -2)}k`);
    for (const ending of CS_ENDINGS) {
      if (w.endsWith(ending) && w.length - ending.length >= 3) all.add(w.slice(0, -ending.length));
    }
  } else if (lang === "hr") {
    // "Posao" and "poslovi", "orao" and "orlovi".
    if (/[^aeiou]?ao$/.test(w) && w.length > 3) all.add(`${w.slice(0, -2)}l`);
    // "Pas" and "psi", "lonac" and "lonci". Never after two consonants, or "vrat" would be "vrt".
    if (/(^|[aeiou])[^aeiou]a[^aeiou]$/.test(w)) all.add(w.slice(0, -2) + w.slice(-1));
    for (const ending of HR_ENDINGS) {
      if (!w.endsWith(ending) || w.length - ending.length < 2) continue;
      const stem = w.slice(0, -ending.length);
      all.add(stem);
      // "Ruka" and "ruci", "knjiga" and "knjizi", "vrh" and "vrsi".
      const soft = { c: "k", z: "g", s: "h" }[stem.slice(-1)];
      if (soft && /^[ie]/.test(ending)) all.add(stem.slice(0, -1) + soft);
    }
  } else {
    if (/[^s]s$/.test(w) && w.length > 3) all.add(w.slice(0, -1));
    if (/(s|x|z|ch|sh|o)es$/.test(w)) all.add(w.slice(0, -2));
    if (/ies$/.test(w) && w.length > 4) all.add(`${w.slice(0, -3)}y`);
    if (/ves$/.test(w)) all.add(`${w.slice(0, -3)}f`).add(`${w.slice(0, -3)}fe`);
    const verb = w.match(/^(.{3,})(?:ing|ed)$/)?.[1];
    if (verb)
      all
        .add(verb)
        .add(`${verb}e`)
        .add(verb.replace(/(.)\1$/, "$1"));
  }
  return [...all];
}

/** Whether these are forms of one word, such as "kuća" and "kućama", or "swim" and "swimming". */
export function sameWord(a: string, b: string, lang: Lang): boolean {
  const known = stems(a, lang);
  return bare(a) !== "" && stems(b, lang).some((s) => known.includes(s));
}

/** Whether one word is a form of the other, or hides in it, such as "sun" in "sunflower". */
export function isRelated(a: string, b: string, lang: Lang): boolean {
  const [x, y] = [bare(a), bare(b)];
  if (x === "" || y === "") return false;
  if (x.includes(y) || y.includes(x) || sameWord(a, b, lang)) return true;
  const long = (word: string) => stems(word, lang).filter((s) => s.length > 2);
  return long(a).some((s) => y.includes(s)) || long(b).some((s) => x.includes(s));
}
