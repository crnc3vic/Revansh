import type { Poster } from "@gamerr/kit/stage";
import { buildCrate, buildTank } from "./view/models.ts";

/** Two tanks around the box that both want. */
export const poster: Poster = () => {
  const crate = buildCrate();
  crate.position.set(0.1, 0, -1.7);
  const tanks = [0, 1].map((seat, i) => {
    const { group, gun } = buildTank(seat, false);
    group.position.set(i === 0 ? -1.55 : 1.55, 0, 0.7);
    group.rotation.y = -Math.PI / 2 + (i === 0 ? 0.55 : -0.55);
    gun.rotation.y = i === 0 ? 0.35 : -0.35;
    return group;
  });
  return [crate, ...tanks];
};
