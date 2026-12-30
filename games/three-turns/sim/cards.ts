import type { Lang } from "@gamerr/kit";
import list from "../content/cards.json" with { type: "json" };

/** Something that can be told in words, in one word and with hands and feet. */
export interface Card {
  id: string;
  lang: string;
  text: string;
}

/** Each language has its own list, because everybody in the room speaks the same one. */
const listOf = (lang: Lang): readonly Card[] => (list as Card[]).filter((entry) => entry.lang === lang);
const LISTS: Readonly<Record<Lang, readonly Card[]>> = { en: listOf("en"), hr: listOf("hr"), cs: listOf("cs") };

export const cards = (lang: Lang): readonly Card[] => LISTS[lang];
