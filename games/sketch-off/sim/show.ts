import { addStroke, type Drawing, type Emit, emptyDrawing, type Input, NO_INPUT, STEP, shuffle } from "@gamerr/kit";
import { DOODLES, type Doodle } from "@gamerr/kit/doodles";
import type { State } from "./index.ts";
import { RULES } from "./rules.ts";

/** Between two rounds everybody draws the same two things in one picture, and then all pictures hang side by side. */
export interface Show {
  /** Counts the shows of this match from 1. */
  n: number;
  /** Two places in `DOODLES`. */
  words: [number, number];
  /** In the order in which they hang. Whose is whose stays a secret until the prizes. */
  sheets: Sheet[];
}

export interface Sheet extends Drawing {
  seat: number;
  /** Seats of those who chose it. */
  fans: number[];
}

/** The rounds after which a show comes, spread over the match. The last round stays the last. */
export const showsAfter = (rounds: number, shows: number): number[] =>
  Array.from({ length: Math.min(shows, rounds - 1) }, (_, i) =>
    Math.round(((i + 1) * rounds) / (Math.min(shows, rounds - 1) + 1)),
  );

export const paintId = (show: Readonly<Show>) => `paint${show.n}`;
export const judgeId = (show: Readonly<Show>) => `judge${show.n}`;

/** The sheets that a player can vote for: all but their own. */
export const others = (show: Readonly<Show>, seat: number): Sheet[] => show.sheets.filter((s) => s.seat !== seat);

export const showWords = (show: Readonly<Show>): [Doodle, Doodle] =>
  show.words.map((i) => DOODLES[i]) as [Doodle, Doodle];

export function openShow(state: State, words: [number, number]): void {
  state.show = {
    n: (state.show?.n ?? 0) + 1,
    words,
    sheets: shuffle(
      state.rng,
      state.players.map((p) => ({ ...emptyDrawing(), seat: p.seat, fans: [] })),
    ),
  };
  state.phase = "call";
  state.left = RULES.show.callSeconds;
  state.elapsed = 0;
  for (const p of state.players) Object.assign(p, { gained: 0, guess: null, solvedAt: null, order: 0 });
}

/** Returns true when the show is over. */
export function stepShow(state: State, inputs: readonly Input[], emit: Emit): boolean {
  const show = state.show as Show;
  const buzz = state.players.map((p) => p.seat);
  switch (state.phase) {
    case "call":
      if (state.left > 0) return false;
      state.phase = "paint";
      state.left = RULES.show.paintSeconds;
      emit({ type: "draw", power: 0.7, buzz });
      return false;
    case "paint":
      state.elapsed += STEP;
      for (const sheet of show.sheets)
        for (const action of (inputs[sheet.seat] ?? NO_INPUT).actions)
          if (action.type === "stroke" && action.id === paintId(show)) addStroke(sheet, action.points);
      if (state.left > 0) return false;
      state.phase = "judge";
      state.left = RULES.show.judgeSeconds;
      emit({ type: "hang", buzz });
      return false;
    case "judge":
      for (const { seat } of state.players) {
        if (hasVoted(show, seat)) continue;
        const action = (inputs[seat] ?? NO_INPUT).actions.find((a) => a.type === "choice" && a.id === judgeId(show));
        const sheet = action?.type === "choice" ? others(show, seat)[action.value] : undefined;
        if (!sheet) continue;
        sheet.fans.push(seat);
        emit({ type: "vote", seat });
      }
      if (state.left > 0 && !state.players.every((p) => hasVoted(show, p.seat))) return false;
      state.phase = "prizes";
      state.left = RULES.show.prizeSeconds;
      for (const p of state.players) {
        const fans = show.sheets.find((s) => s.seat === p.seat)?.fans.length ?? 0;
        p.gained = fans * RULES.show.vote;
        p.score += p.gained;
        p.fans += fans;
      }
      emit({ type: "reveal", power: 1 });
      return false;
    default:
      return state.left <= 0;
  }
}

export const hasVoted = (show: Readonly<Show>, seat: number): boolean => show.sheets.some((s) => s.fans.includes(seat));
