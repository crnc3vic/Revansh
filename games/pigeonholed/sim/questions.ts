import { type Rng, shuffle } from "@gamerr/kit";
import list from "../content/questions.json" with { type: "json" };

export interface Question {
  id: string;
  en: string;
  hr: string;
  cs: string;
}

export const QUESTIONS: readonly Question[] = list;

const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
export const questionAt = (id: string): Question => byId.get(id) as Question;

/** All of them in a random order: new ones first, then the ones that were shown longest ago. */
export function deck(rng: Rng, seen: readonly string[]): string[] {
  const old = new Set(seen);
  const fresh = QUESTIONS.map((q) => q.id).filter((id) => !old.has(id));
  return [...shuffle(rng, fresh), ...[...old].filter((id) => byId.has(id))];
}
