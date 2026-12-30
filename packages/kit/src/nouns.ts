import cs from "../content/nouns/cs.json" with { type: "json" };
import en from "../content/nouns/en.json" with { type: "json" };
import hr from "../content/nouns/hr.json" with { type: "json" };
import type { Lang } from "./language.ts";

/** A thing that everybody can picture, for games about words. All of them are fit for children. */
export interface Noun {
  id: string;
  /** In small letters. Always one word. */
  word: string;
  /** Five single words that point to it, the best one first. Bots give them, and guess with them. */
  clues: string[];
  /** Up to two words for the family that it belongs to, such as "animal". They fit many nouns. */
  kinds: string[];
}

/** Each language has its own list, because clues do not survive a translation. */
const LISTS: { en: readonly Noun[] } & { [L in Lang]?: readonly Noun[] } = { en, hr, cs };

/** The language that a match can have: the wanted one, or English when there are no words in it. */
export const nounLang = (wanted: Lang | undefined): Lang => (wanted && LISTS[wanted] ? wanted : "en");

export const nouns = (lang: Lang): readonly Noun[] => LISTS[lang] ?? LISTS.en;
