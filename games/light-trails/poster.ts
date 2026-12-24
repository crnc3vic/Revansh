import type { Poster } from "@gamerr/kit/stage";
import { buildBoat } from "./view/boats.ts";

/** Two lantern boats, side by side. */
export const poster: Poster = () =>
  [0, 5].map((seat, i) => {
    const { group } = buildBoat(seat);
    group.position.set(i === 0 ? 0.6 : -0.8, 0, i === 0 ? 1.1 : -1.2);
    group.rotation.y = -0.7;
    return group;
  });
