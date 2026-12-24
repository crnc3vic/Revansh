import { type Rng, shuffle } from "@gamerr/kit";

const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** All pairs in a group. */
export const pairsIn = (group: readonly number[]): string[] =>
  group.flatMap((a, i) => group.slice(i + 1).map((b) => pairKey(a, b)));

/** Everybody writes for two prompts, and every prompt has two writers: a ring of neighbours. */
const ring = (seats: readonly number[]): number[][] =>
  seats.map((seat, i) => [seat, seats[(i + 1) % seats.length] as number]);

/** Draws who meets whom. Of some random draws it takes the one with the fewest pairs that have met before. */
export function draw(rng: Rng, seats: readonly number[], met: readonly string[]): number[][] {
  let best: number[][] = [];
  let fewest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 200 && fewest > 0; i++) {
    const order = shuffle(rng, seats);
    const groups = ring(order);
    const again = groups.flatMap(pairsIn).filter((pair) => met.includes(pair)).length;
    if (again < fewest) {
      fewest = again;
      best = groups;
    }
  }
  return shuffle(
    rng,
    best.map((group) => shuffle(rng, group)),
  );
}
