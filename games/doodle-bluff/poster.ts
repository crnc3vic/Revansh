import type { Poster } from "@gamerr/kit/stage";
import { Mammoth } from "./view/mammoth.ts";
import { fireLight } from "./view/paint.ts";

/** Two mammoths by the fire, one with charcoal in its trunk. */
export const poster: Poster = () =>
  [0, 5].map((seat, i) => {
    const mammoth = new Mammoth(seat, fireLight(), false);
    mammoth.mood = i === 0 ? "drawing" : "calm";
    mammoth.lookX = i === 0 ? 0.6 : -0.6;
    for (let n = 0; n < 30; n++) mammoth.update(0, 0.05, true);
    mammoth.group.position.set(i === 0 ? -0.85 : 0.95, 0, i === 0 ? 0.2 : -0.2);
    mammoth.group.rotation.y = i === 0 ? 0.25 : -0.3;
    return mammoth.group;
  });
