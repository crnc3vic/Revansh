import { type Lang, type Rng, shuffle } from "@gamerr/kit";
import pack from "../content/cards.json" with { type: "json" };

/** The words of a card in one language. */
interface Words {
  /** Three questions that one short answer could fit. */
  questions: string[];
  /** Three answers for bots and for "Answer for me". Each belongs to the question in the same place. */
  ready: string[];
}

export type Entry = { id: string } & { [L in Lang]: Words };

const CARDS: readonly Entry[] = pack;
const BY_ID = new Map(CARDS.map((card) => [card.id, card]));

export const CARD_IDS: readonly string[] = CARDS.map((card) => card.id);

export const cardOf = (id: string, lang: Lang): Words => (BY_ID.get(id) as Entry)[lang];

/** Different cards: new ones first, then the ones that were shown longest ago. */
export function pickCards(rng: Rng, count: number, seen: readonly string[]): string[] {
  const age = new Map(seen.map((id, i) => [id, i + 1]));
  const ageOf = (id: string) => age.get(id) ?? 0;
  return shuffle(rng, CARD_IDS)
    .sort((a, b) => ageOf(a) - ageOf(b))
    .slice(0, count);
}
