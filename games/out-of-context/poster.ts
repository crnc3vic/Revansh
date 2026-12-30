import type { Poster } from "@gamerr/kit/stage";
import { type Mood, Puppet, Workshop } from "./view/puppet.ts";

const MOODS: Mood[] = ["puzzled", "glee", "smug"];

/** Three puppets on their stools. One of them just gave a strange answer. */
export const poster: Poster = () => {
  const shop = new Workshop();
  return [2, 1, 0].map((seat, i) => {
    const puppet = new Puppet(seat, shop, false);
    puppet.mood = MOODS[i] as Mood;
    puppet.lookX = i === 0 ? 0.8 : i === 2 ? -0.8 : 0;
    for (let n = 0; n < 30; n++) puppet.update(0.05, true);
    puppet.group.position.set((i - 1) * 2, 0, i === 1 ? 0.7 : -0.4);
    return puppet.group;
  });
};
