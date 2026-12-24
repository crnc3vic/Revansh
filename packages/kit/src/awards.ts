export interface AwardIdea {
  /** A key in the game's `awards` texts. */
  id: string;
  /** How much a seat did of it. The award needs a value above zero. */
  value(seat: number): number;
}

/**
 * Gives every seat one award. Each idea goes to the seat that stands out most in it, and no two
 * seats get the same one.
 */
export function giveAwards(
  seats: readonly number[],
  ideas: readonly AwardIdea[],
  /** The award of a seat that stands out in nothing. */
  fallback: string,
): Map<number, string> {
  const offers = ideas.flatMap(({ id, value }) => {
    const values = seats.map(value);
    const total = values.reduce((sum, v) => sum + v, 0);
    return total > 0 ? seats.map((seat, i) => ({ seat, id, share: (values[i] as number) / total })) : [];
  });
  offers.sort((a, b) => b.share - a.share || a.seat - b.seat);
  const given = new Map<number, string>();
  const used = new Set<string>();
  for (const { seat, id, share } of offers) {
    if (share <= 0 || given.has(seat) || used.has(id)) continue;
    given.set(seat, id);
    used.add(id);
  }
  for (const seat of seats) if (!given.has(seat)) given.set(seat, fallback);
  return given;
}
