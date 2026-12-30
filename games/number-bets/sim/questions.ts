import { type ByLang, inLang, type Lang, type Rng, shuffle } from "@gamerr/kit";
import pack from "../content/numbers.json" with { type: "json" };

export interface Question extends ByLang<string> {
  id: string;
  topic: string;
  /** A whole number from 0 on. */
  answer: number;
  /** A sign that is the same in every language, such as "km". Not there for a plain count. */
  unit?: string;
  /** The answer is a year. */
  year?: boolean;
  /** The page on which the answer was checked, and when. */
  source: string;
  checked: string;
  family: boolean;
}

export const QUESTIONS: readonly Question[] = pack;

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

export const questionOf = (id: string): Question => BY_ID.get(id) as Question;

export const wording = (q: Question, lang: Lang): string => inLang(q, lang);

/** New questions first, then the ones that were shown longest ago. Neighbours have different topics where possible. */
export function pickQuestions(rng: Rng, count: number, seen: readonly string[], filter: boolean): string[] {
  const usable = (id: string) => BY_ID.has(id) && (!filter || questionOf(id).family);
  const old = new Set(seen.filter(usable));
  const fresh = shuffle(
    rng,
    [...BY_ID.keys()].filter((id) => usable(id) && !old.has(id)),
  );
  const waiting = [...fresh, ...old];
  let left = fresh.length;
  const picked: string[] = [];
  const topics = new Set<string>();
  const pages = new Set<string>();
  while (picked.length < count) {
    // Never reach past the new ones for the sake of a topic.
    const near = waiting.slice(0, left || 1);
    let choice = near.findIndex((id) => !topics.has(questionOf(id).topic));
    if (choice < 0) choice = near.findIndex((id) => !pages.has(questionOf(id).source));
    const [id] = waiting.splice(Math.max(0, choice), 1) as [string];
    left = Math.max(0, left - 1);
    picked.push(id);
    topics.add(questionOf(id).topic);
    pages.add(questionOf(id).source);
  }
  return picked;
}
