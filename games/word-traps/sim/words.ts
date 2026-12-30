import { type ByLang, type Lang, plainText, type Rng, sameCroatianWord, shuffle } from "@gamerr/kit";
import pack from "../content/categories.json" with { type: "json" };
import en from "../words/en.json" with { type: "json" };
import hr from "../words/hr.json" with { type: "json" };

/** The languages with a word list. In any other one, people play with English words. */
export const WORD_LANGS = ["en", "hr", "cs"] as const;
export type WordLang = (typeof WORD_LANGS)[number];

/** The language of the words in a match: the wanted one, or English when it has no word list. */
export const wordLang = (wanted: Lang | undefined): WordLang => WORD_LANGS.find((lang) => lang === wanted) ?? "en";

export interface Category extends ByLang<string> {
  id: string;
  family: boolean;
  /** Words that fit. They decide whether a round can be solved, and the bots play them. Players may type others. */
  words: Record<WordLang, string[]>;
}

export const CATEGORIES: readonly Category[] = pack;
const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
export const categoryOf = (id: string): Category => BY_ID.get(id) as Category;

// Czech starts with the hand-picked vocabulary from every category.
const CZECH = new Set(CATEGORIES.flatMap((c) => c.words.cs));
const LISTS: Record<"en" | "hr", Record<string, string>> = { en, hr };
/** The letters that a word may have, and that a trap can count. */
const LETTERS: Record<WordLang, RegExp> = { en: /^[a-z]+$/, hr: /^[a-zčćđšž]+$/, cs: /^[a-záčďéěíňóřšťúůýž]+$/ };
export const hasGoodLetters = (word: string, lang: WordLang): boolean => LETTERS[lang].test(word);

/** The words that begin with these letters, in order. `tools/words.ts` explains how the list is packed. */
function* wordsFrom(start: string, lang: keyof typeof LISTS): Generator<string> {
  if (!Object.hasOwn(LISTS[lang], start)) return;
  let current = start;
  for (const [, same, rest] of (LISTS[lang][start] as string).matchAll(/([A-Z])(\p{Ll}*)/gu)) {
    current = current.slice(0, (same as string).charCodeAt(0) - 65) + rest;
    yield current;
  }
}
/** So many letters stand before each part of the list. */
const START = 4;

/** Whether the word is in the word list of the language. */
export function isWord(word: string, lang: WordLang): boolean {
  if (word.length < 3 || word.length > 15 || !hasGoodLetters(word, lang)) return false;
  if (lang === "cs") return CZECH.has(word);
  for (const w of wordsFrom(word.slice(0, START), lang)) if (w === word) return true;
  return false;
}

/** What each letter can stand for when somebody types without marks. */
const MARKED: Record<"cs" | "hr", Record<string, string>> = {
  cs: {
    a: "aá",
    c: "cč",
    d: "dď",
    e: "eéě",
    i: "ií",
    n: "nň",
    o: "oó",
    r: "rř",
    s: "sš",
    t: "tť",
    u: "uúů",
    y: "yý",
    z: "zž",
  },
  hr: { c: "cčć", d: "dđ", s: "sš", z: "zž" },
};

/**
 * Restore missing Czech or Croatian marks, as in "lzice" for "lžíce". Try the category first, because
 * "kuca" is a form of "kucati" but in a city it means "kuća".
 */
export function meant(typed: string, lang: WordLang, category: readonly string[]): string {
  if (lang === "en") return plainText(typed);
  const word = typed.normalize("NFC").trim().toLowerCase();
  if (!hasGoodLetters(word, lang) || category.includes(word)) return word;
  const marks = MARKED[lang];
  const can = [...word].map((letter) => marks[letter] ?? letter);
  const fits = (w: string) => w.length === word.length && can.every((letters, i) => letters.includes(w[i] as string));
  const known = category.find(fits);
  if (known || isWord(word, lang)) return known ?? word;
  if (lang === "cs") {
    for (const w of CZECH) if (fits(w)) return w;
    return word;
  }
  let starts = [""];
  for (const letters of can.slice(0, START)) starts = starts.flatMap((s) => [...letters].map((letter) => s + letter));
  for (const start of starts) for (const w of wordsFrom(start, lang)) if (fits(w)) return w;
  return word;
}

/** Whether this is the same word. A Croatian word in another case is no new word. */
export const sameWord = (a: string, b: string, lang: WordLang): boolean =>
  a === b || (lang === "hr" && sameCroatianWord(plainText(a), plainText(b)));

/** New categories first, then the ones that were shown longest ago. */
export function pickCategories(rng: Rng, count: number, seen: readonly string[], filter: boolean): string[] {
  const usable = CATEGORIES.filter((c) => !filter || c.family).map((c) => c.id);
  const old = [...new Set(seen.filter((id) => usable.includes(id)))];
  const fresh = shuffle(
    rng,
    usable.filter((id) => !old.includes(id)),
  );
  return [...fresh, ...old].slice(0, count);
}
