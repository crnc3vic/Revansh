import { type ByLang, LANGS, type Lang, type Rng, shuffle } from "@gamerr/kit";
import pack from "../content/facts.json" with { type: "json" };

export interface Fact {
  id: string;
  /** The language of the text and all answers. */
  lang: Lang;
  /** Holds one gap, written as four underscores. */
  text: string;
  right: string;
  /** Other wordings of the truth. */
  also: string[];
  /** Eight answers that are certainly wrong. Bots, understudies and the game itself use them. */
  lies: string[];
  /** 1: most of the room knows it. 3: one person might. */
  level: number;
  topic: string;
  source: string;
  checked: string;
}

type Words = Pick<Fact, "text" | "right" | "also" | "lies">;

/** As written in the content file: the words of each language stand beside each other. */
export type Entry = Omit<Fact, "lang" | keyof Words> & ByLang<Words>;

const ENTRIES: readonly Entry[] = pack;

/** The facts that this language has. */
const PACKS = Object.fromEntries(
  LANGS.map((lang) => [
    lang,
    new Map(
      ENTRIES.flatMap((entry): [string, Fact][] => {
        const { id, level, topic, source, checked } = entry;
        const words = entry[lang];
        return words ? [[id, { id, level, topic, source, checked, ...words, lang }]] : [];
      }),
    ),
  ]),
) as Record<Lang, Map<string, Fact>>;

export const FACTS: readonly Fact[] = [...PACKS.en.values()];

/** The language of a match: the wanted one, or English when there are no facts in it. */
export const factLang = (wanted: Lang | undefined): Lang => (wanted && PACKS[wanted].size > 0 ? wanted : "en");

export const factsIn = (lang: Lang): Fact[] => [...PACKS[lang].values()];

export const factOf = (id: string, lang: Lang): Fact => PACKS[lang].get(id) as Fact;

/** New facts first, then the ones that were shown longest ago. Neighbours have different topics where possible. */
export function pickFacts(rng: Rng, count: number, seen: readonly string[], lang: Lang): string[] {
  const pack = PACKS[lang];
  const old = new Set(seen);
  const fresh = shuffle(
    rng,
    [...pack.keys()].filter((id) => !old.has(id)),
  );
  const waiting = [...fresh, ...[...old].filter((id) => pack.has(id))];
  let left = fresh.length;
  const picked: string[] = [];
  const topics = new Set<string>();
  while (picked.length < count) {
    // Never reach past the new facts for the sake of a topic.
    const choice = waiting.slice(0, left || 1).findIndex((id) => !topics.has(factOf(id, lang).topic));
    const [id] = waiting.splice(Math.max(0, choice), 1) as [string];
    left = Math.max(0, left - 1);
    picked.push(id);
    topics.add(factOf(id, lang).topic);
  }
  return picked;
}
