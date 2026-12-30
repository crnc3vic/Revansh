import { input, mix, type Rng, randInt, type Skill } from "@gamerr/kit";
import { choicesFor, duelNow, playerAt, type State, taskOf, voteId, voteOf } from "./sim/index.ts";

/** How often a bot takes the reheated joke, for half the points. */
const LAZY: Record<Skill, number> = { easy: 0.85, normal: 0.7, hard: 0.4 };

/** A bot has no humour of its own. It tells the jokes from the pack, and it laughs by chance. */
export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng) {
  // The generator rests while people answer, so a mood lasts for the whole part.
  const mood = (salt: number) => mix(state.rng.s, seat, state.at, salt);
  if (state.phase === "write") {
    const task = taskOf(state, seat);
    if (!task) return input({});
    const { duel, entry, id } = task;
    // A person who is away may come back to a half-written joke, so nothing happens until the last second.
    if (playerAt(state, seat)?.bot === false) {
      if (state.clock > 1) return input({});
      const { draft } = entry;
      return input({ actions: [draft ? { type: "text", id, value: draft } : { type: "card", id, card: "" }] });
    }
    const nth = state.duels.filter((d) => d.entries.some((e) => e.seat === seat && e.lines.length > 0)).length;
    const line = entry.lines.length;
    if (state.age < 7 + mood(1) * 8 + (duel.lines > 1 ? line : nth) * (6 + mood(2) * 6)) return input({});
    if (line === 0 && mood(3 + nth) < LAZY[skill]) return input({ actions: [{ type: "card", id, card: "" }] });
    return input({ actions: [{ type: "text", id, value: entry.ready[line] as string }] });
  }
  if (state.phase === "vote" && voteOf(duelNow(state), seat) < 0) {
    const choices = choicesFor(state, seat);
    if (choices.length === 0 || state.age < 2.5 + mood(5) * 4.5) return input({});
    return input({ actions: [{ type: "choice", id: voteId(state), value: randInt(rng, choices.length) }] });
  }
  return input({});
}
