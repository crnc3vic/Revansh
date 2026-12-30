import { type Rng, shuffle } from "@gamerr/kit";
import { RULES } from "./rules.ts";
import { bit, broken, type RuleId, rulesFor } from "./traps.ts";
import type { WordLang } from "./words.ts";

export interface Pick {
  owner: number;
  rule: RuleId;
}

/** The rules that each word breaks as the first word of a round. */
export const table = (words: readonly string[], lang: WordLang = "en"): number[] =>
  words.map((word) => broken(word, null, lang));

/** Whether each player has enough words that break no trap of the others. */
export function isSolvable(words: readonly number[], picks: readonly Pick[], seats: readonly number[]): boolean {
  return seats.every((seat) => {
    const others = picks.reduce((bits, p) => (p.owner === seat ? bits : bits | bit(p.rule)), 0);
    let clean = 0;
    for (const bits of words) if ((bits & others) === 0 && ++clean >= RULES.solvable) return true;
    return false;
  });
}

/**
 * The oldest traps that go together. The owner of any other trap needs a new one. Leaving out a trap never makes
 * a round harder, so the ones that stay are always solvable.
 */
export function keep(words: readonly number[], picks: readonly Pick[], seats: readonly number[]): Pick[] {
  const kept: Pick[] = [];
  for (const p of picks) if (isSolvable(words, [...kept, p], seats)) kept.push(p);
  return kept;
}

/**
 * New options for these owners, each of which fits the traps that stay. Null when somebody would get none.
 * `not` holds the rules that did not fit.
 */
export function offerAgain(
  rng: Rng,
  lang: WordLang,
  words: readonly number[],
  kept: readonly Pick[],
  owners: readonly number[],
  not: readonly RuleId[],
  seats: readonly number[],
): Map<number, RuleId[]> | null {
  const free = shuffle(
    rng,
    rulesFor(lang)
      .map((r) => r.id)
      .filter((id) => !not.includes(id) && kept.every((k) => k.rule !== id)),
  );
  const offers = new Map<number, RuleId[]>(owners.map((owner) => [owner, []]));
  for (let n = 0; n < RULES.options; n++)
    for (const [owner, mine] of offers) {
      const at = free.findIndex((rule) => isSolvable(words, [...kept, { owner, rule }], seats));
      if (at >= 0) mine.push(...free.splice(at, 1));
    }
  return [...offers.values()].every((mine) => mine.length > 0) ? offers : null;
}

/** These go together in every category, for up to eight players. A test proves it. */
export const EASY: Record<WordLang, readonly RuleId[]> = {
  cs: ["S01", "S02", "S03", "A02", "E04", "N03", "V03", "C01"],
  en: ["S01", "S03", "A02", "E01", "E02", "N03", "D01", "C01"],
  hr: ["S01", "S02", "S03", "A02", "N03", "M01", "V03", "C01"],
};

/** The way out when nothing fits: a trap for everybody from the easy ones. */
export const easyTraps = (rng: Rng, lang: WordLang, seats: readonly number[]): Pick[] => {
  const rules = shuffle(rng, EASY[lang]);
  return seats.map((owner, i) => ({ owner, rule: rules[i] as RuleId }));
};
