import { cleanText, plainText, sameCroatianWord, typos } from "@gamerr/kit";
import type { Fact } from "./facts.ts";
import { RULES } from "./rules.ts";

const cut = (text: string) => [...text].slice(0, RULES.maxLength).join("").trim();

/** All answers look alike: capitals, no quotes, no full stop, no extra article. Otherwise habits give the truth away. */
export function tidy(raw: string, fact: Fact): string {
  // Letters without a picture would make an empty card.
  let text = cleanText(raw.replace(/[\p{Default_Ignorable_Code_Point}\u2800]/gu, ""), RULES.maxLength)
    .replace(/^["'“”„‘’\s.…_-]+|["'“”„‘’\s.,;:!?…_-]+$/gu, "")
    .replaceAll("’", "'");
  if (fact.lang === "en" && !/^(a|an|the) /i.test(fact.right)) text = text.replace(/^(a|an|the) (?=\S)/i, "");
  // Some letters grow in capitals, such as "ß".
  return cut(text.toUpperCase());
}

/**
 * True when a lie is the truth, or so near that people would argue about it. The truth with one more word
 * counts. A long list of words does not, or one lie could test many guesses.
 */
export function isTruth(text: string, fact: Fact): boolean {
  const key = plainText(text);
  const right = plainText(fact.right);
  const extra = key.split(" ").length - right.split(" ").length;
  const same = fact.lang === "hr" ? alikeInCroatian : alike;
  if (extra <= 1 && holds(key, right, fact.lang === "hr" ? sameWord : (a, b) => a === b)) return true;
  return [right, ...fact.also.map(plainText)].some((truth) => same(key, truth));
}

/** Whether all words of `part` stand in `text`, one after the other. */
function holds(text: string, part: string, same: (a: string, b: string) => boolean): boolean {
  const words = text.split(" ");
  const wanted = part.split(" ");
  return words.some((_, i) => wanted.every((word, j) => same(words[i + j] ?? "", word)));
}

function alike(a: string, b: string): boolean {
  if (a === b || `${a}s` === b || a === `${b}s`) return true;
  const shorter = Math.min(a.length, b.length);
  return shorter >= 5 && typos(a, b) <= (shorter >= 9 ? 2 : 1);
}

const alikeInCroatian = (a: string, b: string): boolean =>
  a.split(" ").length === b.split(" ").length && holds(a, b, sameWord);

/** Typing mistakes count only in long words, because short ones have too many neighbours: "kamina" and "kamiona". */
function sameWord(a: string, b: string): boolean {
  const shorter = Math.min(a.length, b.length);
  return sameCroatianWord(a, b) || (shorter >= 7 && typos(a, b) <= (shorter >= 9 ? 2 : 1));
}
