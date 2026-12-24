import type { Poster } from "@gamerr/kit/stage";
import { Gull, Nest } from "./view/gull.ts";

/** Two gulls on stage. One of them finds the other very funny. */
export const poster: Poster = () => {
  const nest = new Nest();
  return [0, 1].map((seat, i) => {
    const gull = new Gull(seat, nest, false);
    gull.mood = i === 0 ? "laugh" : "proud";
    gull.lookX = i === 0 ? 0.8 : -0.8;
    for (let n = 0; n < 30; n++) gull.update(0.05, true);
    gull.note.visible = false;
    gull.group.position.set(i === 0 ? -0.75 : 0.75, 0, 0);
    gull.group.rotation.y = i === 0 ? 0.3 : -0.3;
    return gull.group;
  });
};
