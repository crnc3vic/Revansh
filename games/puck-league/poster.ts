import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { CylinderGeometry, TorusGeometry } from "three";
import { buildFigure } from "./view/figure.ts";

/** An owl, a rooster and the puck that both want. */
export const poster: Poster = () => {
  const puck = clay(
    tint(new CylinderGeometry(0.62, 0.62, 0.3, 32), "#1a1413", 0, 0.15, 0),
    tint(new TorusGeometry(0.6, 0.05, 8, 32).rotateX(Math.PI / 2), "#d9a441", 0, 0.3, 0),
  );
  // On its edge, so that it can be seen from the front.
  puck.rotation.x = 1.25;
  puck.position.set(0, 0.6, 1.5);
  const figures = [0, 1].map((seat, i) => {
    const { group } = buildFigure(seat, i === 0 ? 0 : 1);
    group.position.x = i === 0 ? -1.35 : 1.35;
    group.rotation.y = -Math.PI / 2 + (i === 0 ? 0.4 : -0.4);
    return group;
  });
  return [puck, ...figures];
};
