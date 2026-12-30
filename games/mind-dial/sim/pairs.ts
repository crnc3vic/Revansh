import type { ByLang, Lang } from "@gamerr/kit";
import list from "../content/pairs.json" with { type: "json" };

/** Two opposites. */
export interface Pair {
  id: string;
  lang: string;
  /** What stands at 0 and at 100. */
  ends: string[];
  /** Five things that belong at about 10, 30, 50, 70 and 90, for bots. */
  at: string[];
}

/** Each language has its own list, because players write their clues in one language. */
const listOf = (lang: Lang): readonly Pair[] => (list as Pair[]).filter((entry) => entry.lang === lang);
const LISTS: ByLang<readonly Pair[]> = { en: listOf("en"), hr: listOf("hr"), cs: listOf("cs") };

/** The language of a match: the wanted one, or English when there are no pairs in it. */
export const pairLang = (wanted: Lang | undefined): Lang => (wanted && LISTS[wanted] ? wanted : "en");

export const pairs = (lang: Lang): readonly Pair[] => LISTS[lang] ?? LISTS.en;
/** Where the example with this number belongs. */
export const placeOf = (example: number) => 10 + example * 20;
