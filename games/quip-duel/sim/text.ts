import { cleanText, type Lang } from "@gamerr/kit";

/** What the TV shows of an answer: the player's own words, without anything invisible. */
export function tidy(raw: string, max: number, lang: Lang): string {
  // Letters without a picture would make an empty card.
  const text = cleanText(raw.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, ""), max);
  const [first = "", ...rest] = [...text];
  // A small first letter would tell who types on which phone.
  return first.toLocaleUpperCase(lang).length === 1 ? first.toLocaleUpperCase(lang) + rest.join("") : text;
}
