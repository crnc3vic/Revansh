import { type Input, input, mix, type Rng, rand, randInt, type Skill } from "@gamerr/kit";
import {
  GUESSES,
  type Guess,
  othersOf,
  type Player,
  playerAt,
  type State,
  taskOf,
  writeId,
  writerOf,
} from "./sim/index.ts";

/** How often a bot thinks about its reputation. Otherwise it guesses by chance. */
const THINKS: Record<Skill, number> = { easy: 0, normal: 0.5, hard: 1 };

/**
 * How well a player fits this question in the eyes of the bots. They know nobody, so it is by chance, but all of them
 * share the prejudice. People fit a little better, because the evening is about them.
 */
const fits = (state: Readonly<State>, p: Readonly<Player>) => mix(state.rng.s, state.round, p.seat) + (p.bot ? 0 : 0.2);

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = playerAt(state, seat);
  if (!me) return input({});
  // The generator rests while people answer, so a mood lasts for the whole part.
  const mood = (salt: number) => mix(state.rng.s, seat, state.round, salt);
  if (state.phase === "write") {
    if (writerOf(state) !== seat) return input({});
    // The writer is away and may come back to a half-written question. The others do not wait for the whole clock.
    if (state.age < 12) return input({});
    const id = writeId(state);
    const { draft, tries } = state;
    return input({
      actions: [draft && tries === 0 ? { type: "text", id, value: draft } : { type: "card", id, card: "" }],
    });
  }
  if (state.phase !== "vote") return input({});
  const task = taskOf(state, me);
  if (!task) return input({});
  const done = me.votes.length + (me.guess === null ? 0 : 1);
  if (state.age < 2 + mood(1) * 4 + done * (1.4 + mood(2) * 1.6)) return input({});
  const choose = (value: number) => input({ actions: [{ type: "choice", id: task.id, value }] });
  if (task.kind === "guess") return choose(GUESSES.indexOf(guess(state, me, rand(rng) < THINKS[skill], rng)));
  const seats = task.kind === "vote" ? othersOf(state, seat) : state.players.map((p) => p.seat);
  const likes = seats.map((s) => fits(state, playerAt(state, s) as Player) + rand(rng) * 0.7);
  return choose(likes.indexOf(Math.max(...likes)));
}

function guess(state: Readonly<State>, me: Readonly<Player>, thinks: boolean, rng: Rng): Guess {
  if (!thinks) return GUESSES[randInt(rng, GUESSES.length)] as Guess;
  const mine = fits(state, me);
  const better = state.players.filter((p) => fits(state, p) > mine).length;
  if (better === 0) return "most";
  return better >= state.players.length / 2 ? "none" : "some";
}
