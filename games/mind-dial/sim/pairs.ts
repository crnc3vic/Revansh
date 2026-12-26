import type { Lang } from "@gamerr/kit";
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
const LISTS: Readonly<Record<Lang, readonly Pair[]>> = { en: listOf("en"), hr: listOf("hr"), cs: listOf("cs") };

export const pairs = (lang: Lang): readonly Pair[] => LISTS[lang];
/** Where the example with this number belongs. */
export const placeOf = (example: number) => 10 + example * 20;
