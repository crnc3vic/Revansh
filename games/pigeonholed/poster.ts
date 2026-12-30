import type { Poster } from "@gamerr/kit/stage";
import { Loft, Pigeon } from "./view/pigeon.ts";
import { perch, Quarry, Statue } from "./view/statue.ts";

/** Two worthies of the town. One of them is very popular. */
export const poster: Poster = () => {
  const quarry = new Quarry();
  const loft = new Loft();
  return [2, 1].map((seat, i) => {
    const statue = new Statue(seat, quarry, false);
    statue.mood = i === 0 ? "glad" : "sorry";
    statue.lookX = i === 0 ? 0.4 : -0.9;
    statue.lookY = i === 0 ? 0.6 : 0.2;
    for (let n = 0; n < 30; n++) statue.update(0.05, true);
    if (i === 0)
      for (let n = 0; n < 5; n++) {
        const pigeon = new Pigeon(n, loft, false);
        const [x, y, z] = perch(seat, n);
        pigeon.send("here", x, y, z, 1.15, true);
        for (let k = 0; k < 20; k++) pigeon.update(0.05, true);
        statue.group.add(pigeon.group);
      }
    statue.group.position.set(i === 0 ? -1.05 : 1.05, 0, 0);
    statue.group.rotation.y = i === 0 ? 0.18 : -0.22;
    return statue.group;
  });
};
