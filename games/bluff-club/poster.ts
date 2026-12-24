import type { Poster } from "@gamerr/kit/stage";
import { Head, type Mood, Workshop } from "./view/head.ts";

const MOODS: Mood[] = ["sly", "shock", "grin"];

/** Three wooden heads. One of them is lying. */
export const poster: Poster = () => {
  const shop = new Workshop();
  return [2, 0, 5].map((seat, i) => {
    const head = new Head(seat, shop, false);
    head.mood = MOODS[i] as Mood;
    head.lookX = i === 0 ? 1 : i === 2 ? -1 : 0;
    for (let n = 0; n < 30; n++) head.update(0.05, true);
    head.card.visible = false;
    head.group.position.set((i - 1) * 1.55, 0, i === 1 ? 0.7 : -0.5);
    return head.group;
  });
};
