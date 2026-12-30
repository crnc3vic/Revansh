import { type ByLang, inLang, type Lang, type Rng, shuffle } from "@gamerr/kit";
import pack from "../content/surveys.json" with { type: "json" };

export interface Question extends ByLang<string> {
  id: string;
  topic: string;
  percent: number;
  /** Who asked. */
  by: string;
  /** Where the result was published. */
  source: string;
  sampleSize: number;
  /** A year, or a year and a month. */
  surveyDate: string;
  /** When the number was compared with the page. */
  checked: string;
  family: boolean;
}

export const QUESTIONS: readonly Question[] = pack;

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

export const questionOf = (id: string): Question => BY_ID.get(id) as Question;

export const wording = (q: Question, lang: Lang): string => inLang(q, lang);

/** New questions first, then the ones that were shown longest ago. Each topic comes once before any comes twice. */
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
  const times = new Map<string, number>();
  const used = (id: string) => times.get(questionOf(id).topic) ?? 0;
  while (picked.length < count) {
    // Never reach past the new ones for the sake of a topic.
    const near = waiting.slice(0, left || 1);
    const least = Math.min(...near.map(used));
    const [id] = waiting.splice(
      near.findIndex((q) => used(q) === least),
      1,
    ) as [string];
    left = Math.max(0, left - 1);
    times.set(questionOf(id).topic, used(id) + 1);
    picked.push(id);
  }
  return picked;
}
