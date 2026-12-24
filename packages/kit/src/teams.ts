import type { Seat } from "./game.ts";
import { type Rng, shuffle } from "./random.ts";

/** One of the two teams of a match: its place in the `teams` of the game. */
export type Side = 0 | 1;

export interface TeamLook {
  /** A key in the game's `teams` texts. */
  id: string;
  color: string;
}

/** A team needs somebody who gives and somebody who gets. */
export const MIN_TEAM = 2;

export const otherSide = (side: Side): Side => (side === 0 ? 1 : 0);

/**
 * Puts every seat into a team by lot. The sizes differ by one at most, and so do the numbers of people, because
 * bots come last. Seats that already have a team keep it.
 */
export function splitTeams(rng: Rng, seats: readonly Seat[]): Seat[] {
  const size: [number, number] = [0, 0];
  for (const { team } of seats) if (team !== undefined) size[team]++;
  const team = new Map<number, Side>();
  const lot = shuffle(rng, seats);
  let next: Side = shuffle(rng, [0, 1] as const)[0] as Side;
  for (const seat of [...lot.filter((s) => !s.bot), ...lot.filter((s) => s.bot)]) {
    if (seat.team !== undefined) continue;
    const side: Side = size[0] === size[1] ? next : size[0] < size[1] ? 0 : 1;
    team.set(seat.id, side);
    size[side]++;
    next = otherSide(side);
  }
  return seats.map((s) => ({ ...s, team: s.team ?? (team.get(s.id) as Side) }));
}

/** Whether both teams are large enough to start. */
export const teamsReady = (seats: readonly Seat[]): boolean =>
  ([0, 1] as const).every((side) => seats.filter((s) => s.team === side).length >= MIN_TEAM);
