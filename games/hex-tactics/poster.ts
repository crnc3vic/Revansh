import type { Poster } from "@gamerr/kit/stage";
import { KINDS } from "./sim/rules.ts";
import { Figure, Wardrobe } from "./view/gnomes.ts";

/** Garden gnomes of three armies. */
export const poster: Poster = () =>
  [0, 1, 2].map((seat, i) => {
    const { root } = new Figure(new Wardrobe(seat), seat, KINDS[[2, 1, 3][i] as number] ?? "pot", false);
    root.position.set([0, -0.62, 0.62][i] as number, 0, i === 0 ? 0.3 : -0.2);
    root.rotation.y = [0, 0.3, -0.3][i] as number;
    return root;
  });
