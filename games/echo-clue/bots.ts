import { type Input, input, type Lang, mix, type Rng, randInt, type Skill, sameWord } from "@gamerr/kit";
import { type Noun, nouns } from "@gamerr/kit/nouns";
import {
  betId,
  checkClue,
  clueId,
  cluesBy,
  guesserOf,
  guessId,
  heardClues,
  isDone,
  playerAt,
  type State,
} from "./sim/index.ts";

/** How strongly a bot goes for the first idea, which is also the first idea of everybody else. */
const OBVIOUS: Record<Skill, number> = { easy: 0.45, normal: 0.25, hard: 0.1 };
/** How sure a bot has to be before it answers. */
const SURE: Record<Skill, number> = { easy: 4, normal: 7, hard: 8 };
/** How often a bot misses what the clues say. */
const DEAF: Record<Skill, number> = { easy: 0.3, normal: 0.12, hard: 0.03 };

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return input({});
  const guesser = guesserOf(state) === seat;
  const mood = mix(state.rng.s, seat, state.turn, cluesBy(state, seat).length);
  // A person who is away may be back in a moment.
  if (state.age < (me.bot ? 3.5 + mood * 6 : 15)) return input({});
  if (state.phase === "clue" && !guesser && !isDone(state, seat))
    return input({ actions: [{ type: "text", id: clueId(state, seat), value: think(state, seat, skill, rng) }] });
  if (state.phase === "guess" && guesser) {
    const answer = mix(state.rng.s, state.turn) < DEAF[skill] ? null : guess(state, SURE[skill]);
    return input({
      actions: [
        answer ? { type: "text", id: guessId(state), value: answer } : { type: "card", id: guessId(state), card: "" },
      ],
    });
  }
  if (state.phase === "guess" && !state.bets.some((b) => b.seat === seat))
    return input({ actions: [{ type: "choice", id: betId(state), value: randInt(rng, 2) }] });
  return input({});
}

/** One of the ideas that belong to the word. A good bot avoids the one that everybody has. */
function think(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): string {
  const noun = nouns(state.lang).find((n) => n.id === state.word.id) as Noun;
  const ideas = [...noun.clues, ...noun.kinds].filter((c) => checkClue(state, seat, c) === null);
  if (ideas.length === 0) return "abrakadabra";
  return (rng01(rng) < OBVIOUS[skill] ? ideas[0] : ideas[randInt(rng, ideas.length)]) as string;
}
const rng01 = (rng: Rng) => randInt(rng, 1000) / 1000;

/** The word that fits the clues best, or null when nothing fits well enough. It never looks at the secret. */
function guess(state: Readonly<State>, sure: number): string | null {
  const { lang } = state;
  const heard = heardClues(state).map((c) => c.text);
  const known = new Map(heard.map((c) => [c, nouns(lang).find((n) => sameWord(n.word, c, lang))]));
  let best: { word: string; fit: number } | null = null;
  for (const noun of nouns(lang)) {
    if (state.past.some((p) => p.word === noun.word)) continue;
    let fit = 0;
    for (const clue of heard) fit += pull(clue, known.get(clue), noun, lang);
    if (!best || fit > best.fit) best = { word: noun.word, fit };
  }
  return best && best.fit >= sure ? best.word : null;
}

/** How strongly a clue points to a word. `thing` is the clue itself, when it is in the list too. */
function pull(clue: string, thing: Noun | undefined, noun: Noun, lang: Lang): number {
  const at = noun.clues.findIndex((c) => sameWord(c, clue, lang));
  if (at >= 0) return 6 - at * 0.5;
  if (noun.kinds.some((k) => sameWord(k, clue, lang))) return 2.5;
  return thing?.clues.some((c) => sameWord(c, noun.word, lang)) ? 2 : 0;
}
