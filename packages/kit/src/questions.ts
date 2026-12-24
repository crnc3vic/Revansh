import arts from "../content/questions/arts.json" with { type: "json" };
import film from "../content/questions/film.json" with { type: "json" };
import food from "../content/questions/food.json" with { type: "json" };
import geography from "../content/questions/geography.json" with { type: "json" };
import history from "../content/questions/history.json" with { type: "json" };
import music from "../content/questions/music.json" with { type: "json" };
import nature from "../content/questions/nature.json" with { type: "json" };
import science from "../content/questions/science.json" with { type: "json" };
import sport from "../content/questions/sport.json" with { type: "json" };
import type { Lang } from "./language.ts";
import { type Rng, shuffle } from "./random.ts";

export type Level = 1 | 2 | 3;
/** What a question is about. A game that shows topics has their names in its texts. */
export type Topic = "geography" | "nature" | "science" | "history" | "food" | "sport" | "film" | "music" | "arts";

/** What a question says in one language. */
export interface Words {
  text: string;
  right: string;
  wrong: string[];
}

/** A question without a translation is never asked on a TV in that language. */
export type Item = {
  id: string;
  level: Level;
  topic: Topic;
  /** Only for one of many questions of the same kind, such as `capital`. A match asks one of each kind if it can. */
  series?: string;
  source: string;
  checked: string;
  en: Words;
} & { [L in Lang]?: Words };

/** To add a topic, add its name above and its file here. */
const PACKS = { geography, nature, science, history, food, sport, film, music, arts } satisfies Record<Topic, unknown>;

export const TOPIC_IDS = Object.keys(PACKS) as Topic[];

/** A question is known by its place in this list during a match, and by its id outside. */
export const ITEMS = Object.values(PACKS).flat() as readonly Item[];

const BY_ID = new Map(ITEMS.map((item) => [item.id, item]));

/** A question in this language, if it was translated. */
export const wordsOf = (id: string, lang: Lang): Words | undefined => BY_ID.get(id)?.[lang];

/** More than the longest match can ask. A TV whose language has fewer asks in English. */
const ENOUGH = 20;

/** The language in which a TV asks. */
export const askedIn = (lang: Lang = "en"): Lang => (ITEMS.filter((item) => item[lang]).length >= ENOUGH ? lang : "en");

/** The four answers in this order: 0 is the right one, 1 to 3 are the wrong ones as in the pack. */
export const arrange = ({ right, wrong }: Words, order: readonly number[]): string[] =>
  order.map((i) => [right, ...wrong][i] as string);

/** The questions that a match can ask, as places in `ITEMS`. Plain data, for the state of a game. */
export interface Deck {
  /** New ones first, then the ones seen longest ago. */
  places: number[];
  /** How many of them are new. */
  fresh: number;
}

export function dealQuestions(rng: Rng, lang: Lang, seen: readonly string[] = []): Deck {
  const age = new Map(seen.map((id, i) => [id, i + 1]));
  const ageOf = (i: number) => age.get((ITEMS[i] as Item).id) ?? 0;
  const places = shuffle(
    rng,
    ITEMS.map((_, i) => i).filter((i) => ITEMS[i]?.[lang]),
  ).sort((a, b) => ageOf(a) - ageOf(b));
  return { places, fresh: places.filter((i) => ageOf(i) === 0).length };
}

/**
 * Takes the next question of this level, and of this topic if there is one. `shown` holds the ids that the match has
 * asked. It never prefers a question that this TV has seen to a new one that fits. Among the new ones it looks for
 * another topic than just before, takes turns between single questions and series, and avoids a series that was used.
 */
export function drawQuestion(deck: Deck, shown: readonly string[], level: Level, topic: Topic | null = null): Item {
  const before = shown.map((id) => BY_ID.get(id));
  const recent = new Set(before.slice(-3).map((item) => item?.topic));
  const used = new Set(before.map((item) => item?.series).filter((series) => series !== undefined));
  const last = before.at(-1);
  const fits = (item: Item) => item.level === level && (topic === null || item.topic === topic);
  const mixes = (item: Item) => fits(item) && (topic !== null || !recent.has(item.topic));
  const varies = (item: Item) => mixes(item) && !(item.series && used.has(item.series));
  const alternates = (item: Item) => varies(item) && (!last || !last.series !== !item.series);
  const find = (good: (item: Item) => boolean, most: number) => {
    const at = deck.places.findIndex((i, n) => n >= most || good(ITEMS[i] as Item));
    return at < most ? at : -1;
  };
  const all = deck.places.length;
  let at = -1;
  for (const [good, most] of [
    [alternates, deck.fresh],
    [varies, deck.fresh],
    [mixes, deck.fresh],
    [fits, deck.fresh],
    [mixes, all],
    [fits, all],
    // A topic with few translations can run out of a level.
    [(item: Item) => item.topic === topic, all],
  ] as const) {
    if (at < 0) at = find(good, most);
  }
  if (at < 0) at = 0;
  if (at < deck.fresh) deck.fresh--;
  const [place] = deck.places.splice(at, 1);
  return ITEMS[place as number] as Item;
}
