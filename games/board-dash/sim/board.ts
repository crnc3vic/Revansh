import { type Rng, randInt } from "@gamerr/kit";
import { RULES } from "./rules.ts";

export type Stone = "plain" | "lantern" | "toadstool" | "slime";

/**
 * Lays special stones along the path. Every stretch of six has one lantern, one toadstool and one
 * slime stone. A toadstool or a slime stone never leads to another one of them.
 */
export function layPath(rng: Rng): Stone[] {
  const path: Stone[] = Array.from({ length: RULES.goal + 1 }, () => "plain");
  const moves = (i: number) => path[i] === "toadstool" || path[i] === "slime";
  for (let from = 2; from + 6 <= RULES.goal; from += 6) {
    for (const kind of ["toadstool", "slime", "lantern"] as const) {
      const target = (i: number) => (kind === "toadstool" ? i + RULES.toadstool : i - RULES.slime);
      const free = [0, 1, 2, 3, 4, 5]
        .map((k) => from + k)
        .filter((i) => {
          if (path[i] !== "plain") return false;
          if (kind === "lantern") return true;
          if (moves(target(i))) return false;
          const hit = (j: number) =>
            (path[j] === "toadstool" && j + RULES.toadstool === i) || (path[j] === "slime" && j - RULES.slime === i);
          return !path.some((_, j) => hit(j));
        });
      const spot = free[randInt(rng, Math.max(1, free.length))];
      if (spot !== undefined) path[spot] = kind;
    }
  }
  return path;
}
