import type { Poster } from "@gamerr/kit/stage";
import { MeshPhongMaterial } from "three";
import { Toy } from "./view/toy.ts";

/** Three wind-up athletes on their way to the line. */
export const poster: Poster = () => {
  // Tin without a room to mirror would look dull.
  const tin = new MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: "#8a8a8a" });
  return [0, 1, 2].map((seat, i) => {
    const toy = new Toy(seat, tin as never);
    toy.run(i * 0.8 + 0.5, 0.6);
    toy.root.position.set((i - 1) * 1.55, 0, i === 1 ? 0.6 : -0.4);
    toy.root.rotation.y = (1 - i) * 0.3;
    return toy.root;
  });
};
