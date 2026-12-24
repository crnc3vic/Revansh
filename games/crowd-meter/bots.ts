import { input, mix, type Skill } from "@gamerr/kit";
import { active, duelOpen, playerAt, questionNow, type State, sideId, slideId } from "./sim/index.ts";
import { RULES } from "./sim/rules.ts";

/** How many points a bot's idea is off at most. Small errors are more likely than large ones. */
const DOUBT: Record<Skill, number> = { easy: 45, normal: 32, hard: 22 };

/**
 * A bot has an idea of the number, which is the truth with an error that depends on its skill. It sets the needle
 * there, and it judges the needle of others by it. In the turns of others it moves its own slider too.
 */
export function bot(state: Readonly<State>, seat: number, skill: Skill) {
  const me = playerAt(state, seat);
  if (!me) return input({});
  // The generator rests during a match, so a mood lasts for the whole turn.
  const mood = (salt: number) => mix(state.rng.s, seat, salt + state.turn * 10 + (state.phase === "duel" ? 5 : 0));
  const error = (mood(1) + mood(2) - 1) * DOUBT[skill];
  const idea = Math.round(Math.min(98, Math.max(2, questionNow(state).percent + error)));
  const id = slideId(state);
  switch (state.phase) {
    case "guess":
    case "duel": {
      if (me.locked || (state.phase === "duel" && (!duelOpen(state) || !state.duel.tied.includes(seat)))) break;
      const start = 2 + mood(3) * 3;
      if (state.age < start) break;
      // It feels its way to the number.
      const way = Math.min(1, (state.age - start) / 4);
      const at = Math.round(idea + Math.cos(way * 9) * (1 - way) * 22);
      if (way < 1) {
        if (at !== me.value) return input({ actions: [{ type: "slide", id, value: Math.min(100, Math.max(0, at)) }] });
        break;
      }
      if (me.value !== idea) return input({ actions: [{ type: "slide", id, value: idea }] });
      if ((state.phase === "duel" || active(state) === me) && state.age > start + 4.5)
        return input({ actions: [{ type: "card", id, card: "" }] });
      break;
    }
    case "challenge": {
      if (active(state) === me || me.side !== null || state.age < 2 + mood(4) * 4) break;
      const off = idea - active(state).value;
      const far = Math.abs(off) > RULES.far + 4 ? 1 : 0;
      const value = off > 0 || (off === 0 && mood(5) < 0.5) ? 2 + far : 1 - far;
      return input({ actions: [{ type: "choice", id: sideId(state), value }] });
    }
  }
  return input({});
}
