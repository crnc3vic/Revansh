import { type Input, input, mix, type Rng, type Skill } from "@gamerr/kit";
import { cardId, GOT, isFinished, LEAVE, playerAt, type State, stageId, starOf, writeId } from "./sim/index.ts";

/** Seconds that a team of bots needs for a card. */
const PACE: Record<Skill, number> = { easy: 5.5, normal: 4.5, hard: 3.6 };
/** Together with the five seconds before a bot takes over, a player who left has a quarter of a minute to return. */
const PATIENCE = 10;

/**
 * Nobody can guess for a bot, so a match needs four people. A bot sits in only for somebody who has left: it ends the
 * turn, and never says that a card was guessed. Matches between bots exist only in tests, and there they pretend.
 */
export function bot(state: Readonly<State>, seat: number, skill: Skill, _rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return input({});
  if (state.phase === "write") {
    if (isFinished(state, seat) || state.age < (me.bot ? 2 : PATIENCE)) return input({});
    return input({ actions: [{ type: "card", id: writeId(state, seat), card: "" }] });
  }
  if (starOf(state) !== seat) return input({});
  if (!me.bot) {
    if ((state.phase !== "ready" && state.phase !== "play") || state.age < PATIENCE) return input({});
    return input({ actions: [{ type: "card", id: stageId(state), card: LEAVE }] });
  }
  if (state.phase === "ready" && state.age > 1.5)
    return input({ actions: [{ type: "card", id: stageId(state), card: "" }] });
  const luck = mix(state.rng.s, seat, state.held);
  if (state.phase !== "play" || state.cardAge < PACE[skill] * (0.5 + luck)) return input({});
  return input({ actions: [{ type: "choice", id: cardId(state), value: GOT }] });
}
