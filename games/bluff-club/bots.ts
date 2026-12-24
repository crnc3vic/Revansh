import { input, mix, type Rng, rand, randInt, type Skill } from "@gamerr/kit";
import {
  choicesFor,
  duelId,
  duelOpen,
  factNow,
  playerAt,
  pointId,
  type State,
  suspectsFor,
  voteId,
  writeId,
} from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/** The chance to know the truth of a level 1 fact, and the chance to read the writer's face. */
const SKILL: Record<Skill, { knows: number; reads: number }> = {
  easy: { knows: 0.15, reads: 0.05 },
  normal: { knows: 0.3, reads: 0.15 },
  hard: { knows: 0.5, reads: 0.3 },
};
const BY_LEVEL = [1, 1, 0.8, 0.6];

/**
 * A bot cannot read or lie by itself. It takes a lie from the pack, and it "knows" a truth or a face by chance.
 * Everything else is a guess among the answers on its own phone.
 */
export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng) {
  const me = playerAt(state, seat);
  if (!me) return input({});
  // The generator rests while people answer, so a mood lasts for the whole part.
  const mood = (salt: number) => mix(state.rng.s, seat, salt);
  const pick = (id: string, value: number) => input({ actions: [{ type: "choice", id, value }] });
  const { knows, reads } = SKILL[skill];
  switch (state.phase) {
    case "write": {
      if (me.lie !== null || me.sends >= RULES.sends || state.age < 5 + mood(1) * 11) break;
      const lie = state.lies[state.players.indexOf(me)] as string;
      return input({ actions: [{ type: "text", id: writeId(state, me), value: lie }] });
    }
    case "vote": {
      if (me.vote !== null || state.age < 4 + mood(2) * 7) break;
      const choices = choicesFor(state, seat);
      const right = choices.findIndex((i) => state.cards[i]?.truth);
      const sure = rand(rng) < knows * (BY_LEVEL[factNow(state).level] as number);
      return pick(voteId(state), sure ? right : randInt(rng, choices.length));
    }
    case "point": {
      if (me.point !== null || state.age < 3 + mood(3) * 7) break;
      const suspects = suspectsFor(state, seat);
      const writer = suspects.findIndex((s) => state.cards[state.big]?.authors.includes(s));
      return pick(pointId(state), writer >= 0 && rand(rng) < reads ? writer : randInt(rng, suspects.length));
    }
    case "duel": {
      if (!duelOpen(state) || me.vote !== null || !state.duel.tied.includes(seat)) break;
      if (state.age < RULES.duelRead + 1.5 + mood(4) * 5) break;
      const right = state.cards.findIndex((c) => c.truth);
      return pick(duelId(state), rand(rng) < knows ? right : randInt(rng, state.cards.length));
    }
  }
  return input({});
}
