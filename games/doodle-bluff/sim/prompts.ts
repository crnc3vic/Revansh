import { type ByLang, type Lang, type Rng, shuffle } from "@gamerr/kit";
import pack from "../content/secrets.json" with { type: "json" };

export interface Words {
  /** The true title. */
  text: string;
  /** Seven false ones that fit the drawing. Bots, understudies and the game itself use them. */
  lies: string[];
}

export interface Prompt {
  id: string;
  words: ByLang<Words>;
  /** Names of parts with their middle and size: `snail 36,58,62; clock 80,24,34`. See `drawingOf` in `parts.ts`. */
  doodle: string;
}

export const PROMPTS: readonly Prompt[] = pack.map(({ id, doodle, ...words }) => ({ id, doodle, words }));

/** The language of a match: the wanted one, or English when titles are missing in it. */
export const titleLang = (wanted: Lang | undefined): Lang =>
  wanted && PROMPTS.every((p) => p.words[wanted]) ? wanted : "en";

const byId = new Map(PROMPTS.map((p) => [p.id, p]));

export const promptOf = (id: string): Prompt => byId.get(id) as Prompt;

/** New prompts first, then the ones that were shown longest ago. */
export function pickPrompts(rng: Rng, count: number, seen: readonly string[]): string[] {
  const age = new Map(seen.map((id, i) => [id, i + 1]));
  return shuffle(
    rng,
    PROMPTS.map((p) => p.id),
  )
    .sort((a, b) => (age.get(a) ?? 0) - (age.get(b) ?? 0))
    .slice(0, count);
}
