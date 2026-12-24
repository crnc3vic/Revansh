import type { Poster } from "@gamerr/kit/stage";
import { buildKart, inkSteps } from "./view/kart.ts";

/** Two soapbox racers, one in the wind shadow of the other. */
export const poster: Poster = () =>
  [0, 1].map((seat, i) => {
    const { group, shadow } = buildKart(seat, inkSteps());
    shadow.visible = false;
    group.position.set(i === 0 ? 0.7 : -1.1, 0, i === 0 ? 1.3 : -1.5);
    group.rotation.y = -0.75;
    return group;
  });
