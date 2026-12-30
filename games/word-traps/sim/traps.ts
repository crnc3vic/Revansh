import { WORD_LANGS, type WordLang } from "./words.ts";

/** What a word must not do. Words are in small letters, and Y is a vowel only in Czech. */
export interface Rule {
  id: string;
  /** For the colour on the phone. */
  group: "letter" | "start" | "end" | "length" | "double" | "vowels";
  /** Only for words of these languages. In the others it would catch nearly everything or nearly nothing. */
  only?: readonly WordLang[];
  breaks(word: string, before: string | null, lang: WordLang): boolean;
}

const has = (letter: string) => (word: string) => word.includes(letter);
const matches = (pattern: RegExp) => (word: string) => pattern.test(word);
/** Fold all Czech vowels to the same class for vowel and consonant tests only. */
const sounds = (word: string, lang: WordLang) => (lang === "cs" ? word.replace(/[áéěíóúůyý]/g, "a") : word);
const vowels = (word: string, lang: WordLang) => sounds(word, lang).replace(/[^aeiou]/g, "").length;

/** All rules. Each language has 24 of them, see `rulesFor`. The order is the one on the phone. */
export const CATALOGUE = [
  { id: "L01", group: "letter", breaks: has("e") },
  { id: "L02", group: "letter", only: ["en"], breaks: has("a") },
  { id: "L03", group: "letter", breaks: has("r") },
  { id: "L04", group: "letter", breaks: has("t") },
  { id: "L05", group: "letter", breaks: has("s") },
  { id: "L06", group: "letter", breaks: has("o") },
  { id: "L07", group: "letter", only: ["hr", "cs"], breaks: has("k") },
  { id: "L08", group: "letter", only: ["hr", "cs"], breaks: has("i") },
  { id: "S01", group: "start", breaks: (word, _before, lang) => /^[aeiou]/.test(sounds(word, lang)) },
  { id: "S02", group: "start", breaks: matches(/^[bcp]/) },
  { id: "S03", group: "start", breaks: matches(/^[st]/) },
  { id: "A01", group: "start", breaks: matches(/^[n-zňóřšťúůýž]/) },
  { id: "A02", group: "start", breaks: (word, before) => before !== null && word[0] === before.at(-1) },
  { id: "E01", group: "end", breaks: (word, _before, lang) => /[aeiou]$/.test(sounds(word, lang)) },
  { id: "E02", group: "end", only: ["en"], breaks: matches(/e$/) },
  { id: "E04", group: "end", only: ["hr", "cs"], breaks: matches(/a$/) },
  { id: "E03", group: "end", breaks: matches(/[rn]$/) },
  { id: "N01", group: "length", breaks: (word) => word.length > 6 },
  { id: "N02", group: "length", breaks: (word) => word.length < 5 },
  { id: "N03", group: "length", breaks: (word) => word.length === 5 },
  { id: "N04", group: "length", breaks: (word) => word.length % 2 === 0 },
  { id: "D01", group: "double", only: ["en"], breaks: matches(/(.)\1/) },
  { id: "M01", group: "double", only: ["hr", "cs"], breaks: matches(/[áčćďđéěíňóřšťúůýž]/) },
  { id: "D02", group: "double", breaks: (word) => new Set(word).size < word.length },
  { id: "V01", group: "vowels", only: ["en"], breaks: matches(/[aeiou]{2}/) },
  { id: "V02", group: "vowels", breaks: (word, _before, lang) => vowels(word, lang) >= 3 },
  { id: "V03", group: "vowels", breaks: (word, _before, lang) => vowels(word, lang) === 1 },
  { id: "C01", group: "vowels", breaks: (word, _before, lang) => /[^aeiou]{3}/.test(sounds(word, lang)) },
] as const satisfies readonly Rule[];

export type RuleId = (typeof CATALOGUE)[number]["id"];
const RULES_OF = new Map<WordLang, readonly (Rule & { id: RuleId })[]>(
  WORD_LANGS.map((lang) => [lang, CATALOGUE.filter((r: Rule) => !r.only || r.only.includes(lang))]),
);
/** The public list for words of this language. Every phone can show it. */
export const rulesFor = (lang: WordLang) => RULES_OF.get(lang) as readonly (Rule & { id: RuleId })[];

const PLACE = new Map<string, number>(CATALOGUE.map((r, i) => [r.id, i]));
/** One bit for each rule, because the solvability check and the bots compare many words with many rules. */
export const bit = (id: RuleId): number => 1 << (PLACE.get(id) as number);
export const isRule = (id: string): id is RuleId => PLACE.has(id);

export const breaks = (id: RuleId, word: string, before: string | null, lang: WordLang = "en"): boolean =>
  (CATALOGUE[PLACE.get(id) as number] as Rule).breaks(word, before, lang);

/** The bits of all rules that the word breaks. */
export const broken = (word: string, before: string | null, lang: WordLang = "en"): number =>
  CATALOGUE.reduce((bits, rule: Rule, i) => (rule.breaks(word, before, lang) ? bits | (1 << i) : bits), 0);
