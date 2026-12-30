import { input, mix, type Rng, rand, randInt, type Skill } from "@gamerr/kit";
import { authorNow, DUEL_ID, duelOpen, guessId, isDone, playerAt, type State, writeId } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/** The chance to find the right question. A blind guess has 33%. */
const FINDS: Record<Skill, number> = { easy: 0.4, normal: 0.5, hard: 0.62 };

/** A bot cannot read. It sends the ready answer for its question, and it finds the question of others by chance. */
export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng) {
  const me = playerAt(state, seat);
  if (!me) return input({});
  // The generator of the match rests while people answer, so a mood lasts for the whole part.
  const mood = (salt: number) => mix(state.rng.s, state.turn, seat, salt);
  const pick = (id: string, asked: number) => {
    const wrong = [0, 1, 2].filter((i) => i !== asked);
    const value = rand(rng) < FINDS[skill] ? asked : (wrong[randInt(rng, wrong.length)] as number);
    return input({ actions: [{ type: "choice", id, value }] });
  };
  switch (state.phase) {
    case "write":
      if (isDone(state, me) || state.age < 6 + mood(1) * 14) break;
      return input({ actions: [{ type: "text", id: writeId(state, me), value: me.ready }] });
    case "guess":
      if (isDone(state, me) || state.age < 3 + mood(2) * 6) break;
      return pick(guessId(state), authorNow(state).asked);
    case "duel":
      if (!duelOpen(state) || me.guess !== null || !state.duel.tied.includes(seat) || !state.duel.card) break;
      if (state.age < RULES.duelRead + 2.5 + mood(3) * 5) break;
      return pick(DUEL_ID, state.duel.card.asked);
  }
  return input({});
}
