import { type Input, input, mix, type Rng, type Skill, sameText } from "@gamerr/kit";
import { betId, clueId, dialId, giverOf, guessersOf, LEFT, playerAt, RIGHT, type State } from "./sim/index.ts";
import { placeOf } from "./sim/pairs.ts";

/** How far a bot may be off, in both directions. */
const BLUR: Record<Skill, number> = { easy: 32, normal: 27, hard: 18 };

export function bot(state: Readonly<State>, seat: number, skill: Skill, _rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return input({});
  const mood = mix(state.rng.s, seat, state.turn);
  const mine = me.side === state.side;
  if (state.phase === "clue" && giverOf(state) === seat) {
    // A person who is away may be back in a moment.
    if (state.age < (me.bot ? 5 + mood * 4 : 20)) return input({});
    return input({ actions: [{ type: "text", id: clueId(state), value: bestClue(state) }] });
  }
  if (state.phase === "dial" && mine && giverOf(state) !== seat) return turnDial(state, seat, skill, mood);
  if (state.phase === "bet" && !mine && !state.bets.some((b) => b.seat === seat)) {
    if (state.age < 2 + mood * 4) return input({});
    const value = opinion(state, seat, skill) < state.needle ? LEFT : RIGHT;
    return input({ actions: [{ type: "choice", id: betId(state), value }] });
  }
  return input({});
}

/** The example of this pair that is closest to the target. */
function bestClue(state: Readonly<State>): string {
  const off = (i: number) => Math.abs(placeOf(i) - state.target);
  const best = state.pair.at.map((_, i) => i).sort((a, b) => off(a) - off(b))[0] as number;
  return state.pair.at[best] as string;
}

/** Where this bot would put the clue. It knows the examples, and is lost with an idea of a person. */
function opinion(state: Readonly<State>, seat: number, skill: Skill): number {
  const known = state.pair.at.findIndex((a) => sameText(a, state.clue ?? "", state.lang));
  const doubt = (mix(state.rng.s, seat, state.turn, 7) - 0.5) * 2;
  if (known < 0) return Math.round(50 + doubt * 30);
  return Math.max(0, Math.min(100, Math.round(placeOf(known) + doubt * BLUR[skill])));
}

function turnDial(state: Readonly<State>, seat: number, skill: Skill, mood: number): Input {
  const id = dialId(state);
  const locked = state.locks.includes(seat);
  const lock = locked ? input({}) : input({ actions: [{ type: "card", id, card: "" }] });
  const team = guessersOf(state);
  const people = team.filter((s) => s !== seat && playerAt(state, s)?.bot !== true);
  // People decide where it goes. A bot only agrees with them.
  if (people.length > 0 && state.clock > 8) return people.some((s) => state.locks.includes(s)) ? lock : input({});
  if (state.age < 3 + mood * 2) return input({});
  // One bot turns it, and the others nod.
  const [first] = team.filter((s) => playerAt(state, s)?.bot);
  if (first !== undefined && first !== seat) return state.locks.includes(first) ? lock : input({});
  const goal = opinion(state, seat, skill);
  if (goal === state.needle) return lock;
  // As fast as a finger that is not sure yet.
  if (Math.floor(state.age * 20) === Math.floor((state.age - 1 / 60) * 20)) return input({});
  return input({ actions: [{ type: "slide", id, value: state.needle + Math.sign(goal - state.needle) }] });
}
