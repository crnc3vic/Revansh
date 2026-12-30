import { type ByLang, eachLang, type Lang, type Rng, shuffle } from "@gamerr/kit";
import { answers, DOODLES, type Doodle } from "@gamerr/kit/doodles";
import pack from "../content/words.json" with { type: "json" };

export interface Word {
  id: string;
  /** All that counts as this word, by language. The first one is shown. */
  names: ByLang<string[]>;
  /** Only for words that a bot can draw. */
  doodle?: Doodle;
}

const OWN: readonly ({ id: string } & ByLang<string>)[] = pack;

/** Things that bots can draw, then the words and phrases of this game. */
export const WORDS: readonly Word[] = [
  ...DOODLES.map((doodle) => ({ id: doodle.id, names: answers(doodle), doodle })),
  ...OWN.map((word) => ({ id: word.id, names: eachLang(word, (name) => [name]) })),
];

/** The language of a match: the wanted one, or English when words are missing in it. */
export const wordLang = (wanted: Lang | undefined): Lang =>
  wanted && WORDS.every((w) => w.names[wanted]) ? wanted : "en";

const byId = new Map(WORDS.map((w) => [w.id, w]));

export const wordOf = (id: string): Word => byId.get(id) as Word;

/**
 * One word for each writer, new ones first, then the ones that were shown longest ago. A bot gets a word that it can
 * draw.
 */
export function pickWords(rng: Rng, bots: readonly boolean[], seen: readonly string[]): string[] {
  const age = new Map(seen.map((id, i) => [id, i + 1]));
  const pool = shuffle(rng, WORDS).sort((a, b) => (age.get(a.id) ?? 0) - (age.get(b.id) ?? 0));
  return bots.map((bot) => (pool.splice(bot ? pool.findIndex((w) => w.doodle) : 0, 1)[0] as Word).id);
}
