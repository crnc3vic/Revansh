import type { ByLang, Lang } from "@gamerr/kit";
import list from "../content/cards.json" with { type: "json" };

/** Something that can be told in words, in one word and with hands and feet. */
export interface Card {
  id: string;
  lang: string;
  text: string;
}

/** Each language has its own list, because everybody in the room speaks the same one. */
const listOf = (lang: Lang): readonly Card[] => (list as Card[]).filter((entry) => entry.lang === lang);
const LISTS: ByLang<readonly Card[]> = { en: listOf("en"), hr: listOf("hr"), cs: listOf("cs") };

/** The language of a match: the wanted one, or English when there are no cards in it. */
export const cardLang = (wanted: Lang | undefined): Lang => (wanted && LISTS[wanted] ? wanted : "en");

export const cards = (lang: Lang): readonly Card[] => LISTS[lang] ?? LISTS.en;
