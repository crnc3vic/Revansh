import type { Poster } from "@gamerr/kit/stage";
import { Luggage } from "./view/luggage.ts";

/** Which piece, whose it is, where it lies and how far it leans. */
const PILE = [
  [1, 0, -1.15, 1, 0],
  [1, 1, 1.05, 1, 0.02],
  [0, 2, 0.1, 2.85, -0.05],
  [5, 3, -0.1, 4.3, 0.06],
] as const;

/** Everybody's luggage on one pile. */
export const poster: Poster = () =>
  PILE.map(([piece, seat, x, y, lean]) => {
    const luggage = new Luggage([seat]);
    luggage.begin();
    luggage.add(piece, seat, 0, 0, 0, lean);
    luggage.end();
    luggage.group.position.set(x, y, 0);
    return luggage.group;
  });
